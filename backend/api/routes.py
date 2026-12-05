import datetime
import threading
import time
import uuid
from typing import Dict, List, Optional
from pydantic import BaseModel, ConfigDict, Field, field_validator
from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks, Request
from sqlalchemy.orm import Session
from backend.config import settings
from backend.db.models import TaskRun, GuestQuery, get_db
from backend.graph.builder import graph
from backend.api.auth import get_current_user, get_client_ip, hash_ip, resolve_owner_id
from backend.core.logging import get_logger

logger = get_logger("hive.routes")
router = APIRouter(prefix="/api")

# In-memory sliding window limiter for mid-run steering interrupts
_interrupt_lock = threading.Lock()
_interrupt_timestamps: Dict[str, List[float]] = {}
_INTERRUPT_WINDOW_SECONDS = 300
_INTERRUPT_MAX_PER_WINDOW = 10


def _utcnow_naive() -> datetime.datetime:
    return datetime.datetime.now(datetime.timezone.utc).replace(tzinfo=None)


class CreateRunRequest(BaseModel):
    task: str = Field(..., min_length=3, max_length=4000)

    @field_validator("task")
    @classmethod
    def validate_non_empty_task(cls, v: str) -> str:
        cleaned = v.strip()
        if len(cleaned) < 3:
            raise ValueError("Task must contain at least 3 non-whitespace characters.")
        return cleaned


class CreateRunResponse(BaseModel):
    run_id: str
    status: str


class InterruptRequest(BaseModel):
    instruction: str = Field(..., min_length=1, max_length=1000)

    @field_validator("instruction")
    @classmethod
    def validate_non_empty_instruction(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("Instruction cannot be empty.")
        return cleaned


class TaskRunSchema(BaseModel):
    id: str
    task: str
    status: str
    final_output: Optional[str] = None
    step_count: int
    token_cost_usd: Optional[float] = 0.0
    created_at: datetime.datetime
    completed_at: Optional[datetime.datetime] = None
    trace_url: Optional[str] = None
    rating: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)


_run_graph_callback = None
active_run_tasks = {}


def register_run_callback(callback_fn):
    global _run_graph_callback
    _run_graph_callback = callback_fn


def _check_interrupt_rate_limit(owner_id: str) -> None:
    now = time.monotonic()
    cutoff = now - _INTERRUPT_WINDOW_SECONDS
    with _interrupt_lock:
        recent = [t for t in _interrupt_timestamps.get(owner_id, []) if t >= cutoff]
        if len(recent) >= _INTERRUPT_MAX_PER_WINDOW:
            raise HTTPException(
                status_code=429,
                detail="Too many steering interrupts. Please wait a few minutes before steering again.",
            )
        recent.append(now)
        _interrupt_timestamps[owner_id] = recent


def _assert_run_ownership(db_run: Optional[TaskRun], owner_id: str, current_user_id: str) -> TaskRun:
    """Enforces strict ownership across all run endpoints."""
    if not db_run:
        raise HTTPException(status_code=404, detail="TaskRun not found")

    if db_run.user_id == owner_id:
        return db_run

    # Only permit legacy unowned runs in local non-production dev for non-guests
    if (
        db_run.user_id is None
        and settings.ENVIRONMENT != "production"
        and current_user_id != "guest_user"
    ):
        return db_run

    raise HTTPException(status_code=403, detail="Not authorized to access this run")


def get_rate_limit_info(user_id: str, client_ip: str, db: Session):
    """
    Checks rate limits:
    - Guest user: max 2 runs per hour (tracked via hashed real client IP).
    - Logged-in/other users: max 4 runs per hour (tracked via TaskRun).
    """
    now = _utcnow_naive()
    one_hour_ago = now - datetime.timedelta(hours=1)

    try:
        twenty_four_hours_ago = now - datetime.timedelta(hours=24)
        db.query(GuestQuery).filter(GuestQuery.created_at < twenty_four_hours_ago).delete()
        db.commit()
    except Exception as e:
        logger.warning("Error cleaning up old guest queries: %s", e)
        db.rollback()

    if user_id == "guest_user":
        ip_hash = hash_ip(client_ip)
        recent_queries = (
            db.query(GuestQuery)
            .filter(
                GuestQuery.ip_hash == ip_hash,
                GuestQuery.created_at >= one_hour_ago,
            )
            .order_by(GuestQuery.created_at.asc())
            .all()
        )

        if len(recent_queries) >= 2:
            reset_at = recent_queries[0].created_at + datetime.timedelta(hours=1)
            return True, reset_at.isoformat() + "Z"
        return False, None
    else:
        recent_runs = (
            db.query(TaskRun)
            .filter(
                TaskRun.user_id == user_id,
                TaskRun.created_at >= one_hour_ago,
            )
            .order_by(TaskRun.created_at.asc())
            .all()
        )

        if len(recent_runs) >= 4:
            reset_at = recent_runs[0].created_at + datetime.timedelta(hours=1)
            return True, reset_at.isoformat() + "Z"
        return False, None


@router.get("/rate-limit-status")
def get_rate_limit_status(
    request: Request,
    db: Session = Depends(get_db),
    current_user_id: str = Depends(get_current_user),
):
    client_ip = get_client_ip(request.headers, request.client.host if request.client else "unknown")
    is_limited, reset_at = get_rate_limit_info(current_user_id, client_ip, db)
    return {
        "rate_limited": is_limited,
        "reset_at": reset_at,
        "user_id": current_user_id,
    }


@router.post("/runs", response_model=CreateRunResponse)
def create_run(
    req: CreateRunRequest,
    background_tasks: BackgroundTasks,
    request: Request,
    db: Session = Depends(get_db),
    current_user_id: str = Depends(get_current_user),
):
    client_ip = get_client_ip(request.headers, request.client.host if request.client else "unknown")
    is_limited, reset_at = get_rate_limit_info(current_user_id, client_ip, db)
    if is_limited:
        raise HTTPException(
            status_code=429,
            detail={
                "message": "You are out of free messages",
                "reset_at": reset_at,
            },
        )

    if current_user_id == "guest_user":
        guest_q = GuestQuery(ip_hash=hash_ip(client_ip))
        db.add(guest_q)
        db.commit()

    run_id = str(uuid.uuid4())
    owner_id = resolve_owner_id(current_user_id, client_ip)

    db_run = TaskRun(
        id=run_id,
        task=req.task,
        status="running",
        step_count=0,
        token_cost_usd=0.0,
        user_id=owner_id,
    )
    db.add(db_run)
    db.commit()
    db.refresh(db_run)

    if _run_graph_callback:
        background_tasks.add_task(_run_graph_callback, run_id, req.task)
    else:
        logger.warning("Graph background execution callback not registered.")

    return CreateRunResponse(run_id=run_id, status="running")


@router.get("/runs/{run_id}", response_model=TaskRunSchema)
def get_run(
    run_id: str,
    request: Request,
    db: Session = Depends(get_db),
    current_user_id: str = Depends(get_current_user),
):
    client_ip = get_client_ip(request.headers, request.client.host if request.client else "unknown")
    owner_id = resolve_owner_id(current_user_id, client_ip)
    db_run = db.query(TaskRun).filter(TaskRun.id == run_id).first()
    return _assert_run_ownership(db_run, owner_id, current_user_id)


@router.get("/runs", response_model=List[TaskRunSchema])
def get_runs(
    db: Session = Depends(get_db),
    current_user_id: str = Depends(get_current_user),
):
    if current_user_id == "guest_user":
        return []

    if settings.ENVIRONMENT == "production":
        query = db.query(TaskRun).filter(TaskRun.user_id == current_user_id)
    else:
        query = db.query(TaskRun).filter(
            (TaskRun.user_id == current_user_id) | (TaskRun.user_id.is_(None))
        )
    return query.order_by(TaskRun.created_at.desc()).limit(20).all()


@router.post("/runs/{run_id}/interrupt")
async def interrupt_run(
    run_id: str,
    req: InterruptRequest,
    request: Request,
    db: Session = Depends(get_db),
    current_user_id: str = Depends(get_current_user),
):
    client_ip = get_client_ip(request.headers, request.client.host if request.client else "unknown")
    owner_id = resolve_owner_id(current_user_id, client_ip)

    db_run = db.query(TaskRun).filter(TaskRun.id == run_id).first()
    _assert_run_ownership(db_run, owner_id, current_user_id)
    _check_interrupt_rate_limit(owner_id)

    try:
        config = {"configurable": {"thread_id": run_id}}
        current_state = await graph.aget_state(config)
        agent_outputs = dict(current_state.values.get("agent_outputs", {}))

        from backend.agents.feedback_store import store_feedback

        store_feedback(run_id, req.instruction)

        agent_outputs["human_feedback"] = req.instruction
        agent_outputs["critic_retries"] = "0"

        await graph.aupdate_state(
            config,
            {
                "agent_outputs": agent_outputs,
                "current_agent": "supervisor",
            },
            as_node="supervisor",
        )

        return {"status": "interrupted"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to interrupt run: {str(e)}")


@router.delete("/runs/{run_id}")
def delete_run(
    run_id: str,
    request: Request,
    db: Session = Depends(get_db),
    current_user_id: str = Depends(get_current_user),
):
    if current_user_id == "guest_user":
        return {"status": "deleted"}
    client_ip = get_client_ip(request.headers, request.client.host if request.client else "unknown")
    owner_id = resolve_owner_id(current_user_id, client_ip)

    db_run = db.query(TaskRun).filter(TaskRun.id == run_id).first()
    _assert_run_ownership(db_run, owner_id, current_user_id)
    db.delete(db_run)
    db.commit()
    return {"status": "deleted"}


class FeedbackRequest(BaseModel):
    rating: str  # "up" | "down"


@router.post("/runs/{run_id}/cancel")
async def cancel_run(
    run_id: str,
    request: Request,
    db: Session = Depends(get_db),
    current_user_id: str = Depends(get_current_user),
):
    client_ip = get_client_ip(request.headers, request.client.host if request.client else "unknown")
    owner_id = resolve_owner_id(current_user_id, client_ip)

    db_run = db.query(TaskRun).filter(TaskRun.id == run_id).first()
    _assert_run_ownership(db_run, owner_id, current_user_id)

    task = active_run_tasks.get(run_id)
    if not task:
        raise HTTPException(status_code=400, detail="Task is not active or already completed")

    task.cancel()

    db_run.status = "cancelled"
    db.commit()

    return {"status": "cancelled"}


@router.post("/runs/{run_id}/feedback")
def submit_feedback(
    run_id: str,
    req: FeedbackRequest,
    request: Request,
    db: Session = Depends(get_db),
    current_user_id: str = Depends(get_current_user),
):
    if current_user_id == "guest_user":
        raise HTTPException(status_code=403, detail="Guest users cannot submit feedback")

    client_ip = get_client_ip(request.headers, request.client.host if request.client else "unknown")
    owner_id = resolve_owner_id(current_user_id, client_ip)

    db_run = db.query(TaskRun).filter(TaskRun.id == run_id).first()
    _assert_run_ownership(db_run, owner_id, current_user_id)

    if req.rating not in ("up", "down"):
        raise HTTPException(status_code=400, detail="Invalid rating. Must be 'up' or 'down'")

    db_run.rating = req.rating
    db.commit()
    return {"status": "success", "rating": req.rating}
