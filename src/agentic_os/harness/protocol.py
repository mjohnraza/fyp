from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, Field, StringConstraints
from typing_extensions import Annotated

from src.agentic_os.schemas.corpus import OutcomeCategory


HarnessTarget = Literal["auto", "puter_chat", "mcp_react_agent", "opportunity_pipeline"]
IntentType = Literal["greeting", "question", "tool_execution", "opportunity_discovery"]
HitlDecision = Literal["pending", "approve", "decline"]


class IntentClassification(BaseModel):
    intent: IntentType
    selected_harness: Literal["puter_chat", "mcp_react_agent", "opportunity_pipeline"]
    confidence: float = Field(ge=0.0, le=1.0)
    reason: str
    detected_skills: List[str] = Field(default_factory=list)


class HarnessEvent(BaseModel):
    stage: str
    status: str
    detail: str
    harness: str
    latency_ms: int = 0


class HarnessBeaconEntry(BaseModel):
    timestamp: str
    session_id: str
    turn_id: str
    user_id: str
    harness: str
    intent: str
    category: str
    tools_invoked: List[str] = Field(default_factory=list)
    hitl_decision: Optional[str] = None
    outcome_status: str
    latency_ms: int = 0
    distilled_pattern: str = ""


class HitlToolNotice(BaseModel):
    name: str
    source: str = "native"
    reason: str = "Requires explicit founder confirmation before execution."


class HarnessRunRequest(BaseModel):
    session_id: Optional[str] = None
    turn_id: Optional[str] = None
    message: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=4000)]
    founder_name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)] = "Founder"
    bio: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)] = (
        "Technical founder exploring productized market opportunities"
    )
    skills_text: str = ""
    category: OutcomeCategory = OutcomeCategory.WORKFLOW_AUTOMATION
    available_hours: float = Field(15.0, ge=1.0, le=100.0)
    budget_usd: float = Field(500.0, ge=0.0)
    time_horizon_months: int = Field(6, ge=1, le=60)
    target_harness: HarnessTarget = "auto"
    selected_tools: List[str] = Field(default_factory=list)
    confirm_checkpoint: bool = False
    hitl_decision: Optional[HitlDecision] = None
    use_llm: bool = False
    attach_mcp: bool = True


class HarnessReplyUpdateRequest(BaseModel):
    assistant_reply: str = Field(..., min_length=1)
    llm_model: str = "Puter.js"


class HarnessRunResponse(BaseModel):
    task_id: str
    session_id: str
    turn_id: str
    status: Literal["AWAITING_HITL", "DECLINED", "COMPLETED", "CHAT_HANDOFF", "FAILED"]
    selected_harness: Literal["puter_chat", "mcp_react_agent", "opportunity_pipeline"]
    routing: IntentClassification
    requires_client_llm: bool = True
    hitl_pending_tools: List[HitlToolNotice] = Field(default_factory=list)
    events: List[HarnessEvent] = Field(default_factory=list)
    assistant_preamble: str = ""
    beacon_context: List[str] = Field(default_factory=list)
    pipeline_result: Optional[Dict[str, Any]] = None
    agent_result: Optional[Dict[str, Any]] = None
