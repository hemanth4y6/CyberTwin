"""Strict request contracts shared by simulation and history routes."""
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field


class Settings(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    id: str = Field(pattern=r"^(aster|nova|demo|co_[a-f0-9]{32})$")
    revision: int | None = Field(default=None, ge=1)
    budget: int = Field(ge=0, le=10_000_000)
    objective: Literal["weighted","count"] = "weighted"
    plan: list[str] = Field(default_factory=list)
    weights: dict[str,int] = Field(default_factory=dict)
    required: list[str] = Field(default_factory=list)
    protect: bool = False
    method: Literal["solver","manual","baseline","greedy"] = "solver"
