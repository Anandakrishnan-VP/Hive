from typing import Any, List, Literal
from pydantic import BaseModel, Field, field_validator


class SupervisorDecision(BaseModel):
    """Structured routing and planning output produced by the Supervisor agent."""

    next_agent: Literal["researcher", "coder", "writer", "critic", "END"] = "END"
    task_plan: List[str] = Field(default_factory=list)
    instruction: str = ""

    @field_validator("task_plan", mode="before")
    @classmethod
    def coerce_task_plan(cls, v: Any) -> List[str]:
        if not isinstance(v, list):
            return []
        return [str(item) for item in v]


class ResearchFindings(BaseModel):
    """Structured research summary produced by the Researcher agent."""

    findings: List[Any] = Field(default_factory=list)
    sources: List[str] = Field(default_factory=list)
    confidence: float = Field(default=0.0, ge=0.0, le=1.0)

    @field_validator("sources", mode="before")
    @classmethod
    def coerce_sources(cls, v: Any) -> List[str]:
        if not isinstance(v, list):
            return []
        return [str(item) for item in v]


class CodeResult(BaseModel):
    """Structured code and execution verification output produced by the Coder agent."""

    code: str = ""
    output: str = ""
    explanation: str = ""


class CriticReview(BaseModel):
    """Structured QA score and improvement feedback produced by the Critic agent."""

    score: int = Field(default=0, ge=0, le=10)
    passed: bool = False
    issues: List[str] = Field(default_factory=list)
    suggestion: str = ""

    @field_validator("score", mode="before")
    @classmethod
    def coerce_score(cls, v: Any) -> int:
        try:
            val = int(float(v))
        except (TypeError, ValueError):
            return 0
        return max(0, min(10, val))

    @field_validator("issues", mode="before")
    @classmethod
    def coerce_issues(cls, v: Any) -> List[str]:
        if not isinstance(v, list):
            return []
        return [str(item) for item in v]
