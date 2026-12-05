import threading
from backend.core.logging import get_logger

logger = get_logger("hive.feedback")

_feedback_lock = threading.Lock()
_pending_feedback = {}


def log_debug(message: str):
    """Logs graph routing and steering diagnostics through structured logging."""
    logger.debug(message)


def store_feedback(run_id: str, feedback: str):
    """Stores a pending human steering instruction for a specific task run."""
    logger.info("Storing steering instruction for run_id=%s", run_id)
    with _feedback_lock:
        _pending_feedback[run_id] = feedback


def retrieve_feedback(run_id: str) -> str:
    """Retrieves and clears the pending human steering instruction for a task run."""
    with _feedback_lock:
        feedback = _pending_feedback.pop(run_id, "")
    if feedback:
        logger.info("Retrieved steering instruction for run_id=%s", run_id)
    return feedback


def peek_feedback(run_id: str) -> str:
    """Checks if there is a pending steering instruction for a task run without clearing it."""
    with _feedback_lock:
        feedback = _pending_feedback.get(run_id, "")
    return feedback
