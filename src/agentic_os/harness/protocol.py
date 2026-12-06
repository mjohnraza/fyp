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


class CustomerProfilePayload(BaseModel):
    customer_id: Optional[str] = None
    customer_name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]
    company: str = ""
    role: str = ""
    contact: str = ""
    category: str = "WORKFLOW_AUTOMATION"
    pain_point: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=2000)]
    symptoms: str = ""
    root_cause: str = ""
    solution_offer: str = ""
    status: Literal["Discovery", "Diagnosing", "Serving Asset", "Retained"] = "Discovery"
    interest_stage: Literal["Interested", "Considering", "Not Interested"] = "Considering"
    before_obstacle: str = ""
    during_obstacle: str = ""
    after_obstacle: str = ""
    capability_relief: str = ""
    notes: str = ""
    source_turn_id: Optional[str] = None


class CustomerProfileRecord(CustomerProfilePayload):
    customer_id: str
    user_id: str
    created_at: str
    updated_at: str


IntegrationChannel = Literal[
    "whatsapp",
    "instagram",
    "telegram",
    "gmail",
    "substack",
    "reddit",
    "linkedin",
]


class IntegrationTogglePayload(BaseModel):
    enabled: bool = False
    handle: str = ""
    automation_mode: Literal["manual_draft", "future_auto"] = "future_auto"


class IntegrationSettingRecord(IntegrationTogglePayload):
    channel: IntegrationChannel
    user_id: str
    updated_at: str


class SalesExperimentGenerateRequest(BaseModel):
    founder_name: str = "Founder"
    customer_id: Optional[str] = None
    customer_name: str = ""
    company: str = ""
    category: str = "WORKFLOW_AUTOMATION"
    pain_point: str = ""
    symptoms: str = ""
    root_cause: str = ""
    solution_offer: str = ""
    skills_text: str = "python, fastapi, n8n"
    target_channel: IntegrationChannel = "whatsapp"
    emoji_preset: str = "pain_mirror"
    custom_emojis: str = ""


class SalesExperimentPayload(BaseModel):
    experiment_id: Optional[str] = None
    experiment_title: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=240)]
    customer_id: Optional[str] = None
    customer_name: str = ""
    company: str = ""
    category: str = "WORKFLOW_AUTOMATION"
    target_channel: IntegrationChannel = "whatsapp"
    emoji_preset: str = "pain_mirror"
    custom_emojis: str = "🎯 ⚡ 🛠️"
    active_variant: Literal["A", "B"] = "A"
    hook_variant_a: str = ""
    hook_variant_b: str = ""
    full_sales_script: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=8000)]
    call_to_action: str = ""
    objection_handlers: Dict[str, str] = Field(default_factory=dict)
    asset_positioning: str = ""
    channel_fit_note: str = ""
    recommended_tone: str = ""
    linked_customer_status: str = ""
    skills_used: List[str] = Field(default_factory=list)


class SalesExperimentRecord(SalesExperimentPayload):
    experiment_id: str
    user_id: str
    created_at: str
    updated_at: str


class AuthorityCustomInputs(BaseModel):
    q1_focus_custom: Annotated[str, StringConstraints(strip_whitespace=True, max_length=240)] = ""
    q2_pair_custom: Annotated[str, StringConstraints(strip_whitespace=True, max_length=240)] = ""
    q3_proof_custom: Annotated[str, StringConstraints(strip_whitespace=True, max_length=320)] = ""
    q4_channel_custom: Annotated[str, StringConstraints(strip_whitespace=True, max_length=240)] = ""
    q5_hours_custom: Optional[float] = Field(None, ge=1.0, le=100.0)
    q6_budget_custom: Optional[float] = Field(None, ge=0.0, le=1000000.0)
    q6_horizon_custom: Optional[int] = Field(None, ge=1, le=60)
    role_summary: Annotated[str, StringConstraints(strip_whitespace=True, max_length=200)] = ""
    target_buyer_custom: Annotated[str, StringConstraints(strip_whitespace=True, max_length=240)] = ""


class AuthorityIntakeRequest(BaseModel):
    authority_id: Optional[str] = None
    founder_name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)] = "Founder"
    mcq_answers: Dict[str, str] = Field(default_factory=dict)
    custom_answers: AuthorityCustomInputs = Field(default_factory=AuthorityCustomInputs)
    category: Optional[str] = None
    bio: Optional[str] = None
    skills_text: Optional[str] = None
    available_hours: Optional[float] = Field(None, ge=1.0, le=100.0)
    budget_usd: Optional[float] = Field(None, ge=0.0)
    time_horizon_months: Optional[int] = Field(None, ge=1, le=60)
    evidence_note: str = ""


class AuthorityProfileRecord(BaseModel):
    authority_id: str
    user_id: str
    authority_title: str
    authority_statement: str
    founder_name: str
    category: str
    category_label: str
    bio: str
    skills_text: str
    available_hours: float
    budget_usd: float
    time_horizon_months: int
    mcq_answers: Dict[str, str] = Field(default_factory=dict)
    custom_answers: AuthorityCustomInputs = Field(default_factory=AuthorityCustomInputs)
    intake_breakdown: Dict[str, Any] = Field(default_factory=dict)
    capability_clusters: List[Dict[str, Any]] = Field(default_factory=list)
    capability_intersections: List[Dict[str, Any]] = Field(default_factory=list)
    contradictions: List[Dict[str, Any]] = Field(default_factory=list)
    fig2_handoff_stages: List[Dict[str, str]] = Field(default_factory=list)
    confidence_score: float = 0.85
    created_at: str
    updated_at: str
