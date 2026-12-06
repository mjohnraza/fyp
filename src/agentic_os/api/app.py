import logging
from fastapi import FastAPI, HTTPException, Security
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field, StringConstraints
from typing import Annotated, List, Optional, Dict, Any
from pathlib import Path
import uvicorn

from src.agentic_os.schemas.corpus import OutcomeCategory
from src.agentic_os.orchestrator.pipeline import MasterOrchestrator
from src.agentic_os.runtime.skill_loader import SkillLoader
from src.agentic_os.runtime.tool_registry import ToolRegistry
from src.agentic_os.runtime.skill_agents import OpportunityCoordinatorAgent
from src.agentic_os.auth import auth_router, get_current_user, PublicUser
from src.agentic_os.agents.authority import AuthorityBuilderAgent
from src.agentic_os.agents.sales_script import SalesScriptGeneratorAgent
from src.agentic_os.harness import (
    AuthorityIntakeRequest,
    CustomerProfilePayload,
    HarnessReplyUpdateRequest,
    HarnessRunRequest,
    IntegrationChannel,
    IntegrationTogglePayload,
    SalesExperimentGenerateRequest,
    SalesExperimentPayload,
    UnifiedHarnessRouter,
)

logger = logging.getLogger(__name__)

app = FastAPI(
    title="Agentic Entrepreneur OS API",
    description="REST API for FAST NUCES FYP-I: Opportunity Discovery Pipeline (OAuth 2.0 Protected)",
    version="1.0.0"
)

app.include_router(auth_router)

orchestrator = MasterOrchestrator()
harness_router_engine = UnifiedHarnessRouter(orchestrator=orchestrator)


class PipelineRunRequest(BaseModel):
    founder_name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)] = "Ahmed"
    bio: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)] = "Senior Python engineer with experience in FastAPI and automation"
    skills_text: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)] = "python, fastapi, n8n, docker, postgresql, rag"
    category: OutcomeCategory = OutcomeCategory.WORKFLOW_AUTOMATION
    available_hours: float = Field(15.0, ge=1.0, le=100.0)
    budget_usd: float = Field(500.0, ge=0.0)
    time_horizon_months: int = Field(6, ge=1, le=60)
    confirm_checkpoint: bool = Field(False, description="Must be explicitly True to unlock Founder Decision Memo")
    stop_on_early_exit: bool = False
    selected_tools: Optional[List[str]] = None


@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "service": "Agentic Entrepreneur OS",
        "version": "1.0.0",
        "institution": "FAST NUCES Karachi"
    }


@app.get("/api/v1/corpus/categories")
def get_categories():
    return [c.value for c in OutcomeCategory]


@app.post("/api/v1/pipeline/run")
def run_full_pipeline(
    req: PipelineRunRequest,
    current_user: PublicUser = Security(get_current_user, scopes=["pipeline:run"]),
):
    if req.confirm_checkpoint and "memo:approve" not in current_user.scopes:
        raise HTTPException(status_code=403, detail="Missing 'memo:approve' scope to confirm checkpoint.")
    try:
        result = orchestrator.run_pipeline(
            founder_name=req.founder_name,
            bio=req.bio,
            skills_text=req.skills_text,
            category=req.category,
            available_hours=req.available_hours,
            budget_usd=req.budget_usd,
            time_horizon_months=req.time_horizon_months,
            confirm_checkpoint=req.confirm_checkpoint,
            stop_on_early_exit=req.stop_on_early_exit
        )
        memo_obj = result.get("founder_decision_memo")
        return {
            "status": result["status"],
            "run_log": result["run_log"],
            "profile": result["profile"].model_dump(),
            "decomposition": result["decomposition"].model_dump(),
            "scorecard": result["scorecard"].model_dump() if result.get("scorecard") else None,
            "value_diagnosis": result["value_diagnosis"].model_dump() if result.get("value_diagnosis") else None,
            "product_suite": result["product_suite"].model_dump() if result.get("product_suite") else None,
            "human_checkpoint": result["human_checkpoint"].model_dump() if result.get("human_checkpoint") else None,
            "founder_decision_memo": memo_obj.model_dump() if memo_obj else None,
            "optimization_audit": result.get("optimization_audit", {}),
            "from_cache": result.get("from_cache", False)
        }
    except ValueError as e:
        raise HTTPException(status_code=422, detail="Invalid pipeline input parameters.") from e
    except Exception:
        logger.exception("Unhandled error during pipeline execution")
        raise HTTPException(status_code=500, detail="Internal pipeline error. Check server logs.")


@app.get("/api/v1/agent/skills")
def list_loaded_skills():
    loader = SkillLoader()
    return [s.model_dump() for s in loader.list_skills()]


@app.get("/api/v1/agent/tools")
def list_available_tools(attach_mcp: bool = False):
    registry = ToolRegistry(attach_mcp=attach_mcp)
    try:
        return [t.model_dump() for t in registry.list_tools()]
    finally:
        registry.close()


@app.post("/api/v1/agent/run")
def run_skill_mcp_agent_loop(
    req: PipelineRunRequest,
    use_llm: bool = False,
    attach_mcp: bool = True,
    current_user: PublicUser = Security(get_current_user, scopes=["agent:run"]),
):
    if req.confirm_checkpoint and "memo:approve" not in current_user.scopes:
        raise HTTPException(status_code=403, detail="Missing 'memo:approve' scope to approve human-in-the-loop tools.")
    try:
        coordinator = OpportunityCoordinatorAgent(attach_mcp=attach_mcp, use_llm=use_llm)
        exec_result = coordinator.run(
            founder_name=req.founder_name,
            skills_text=req.skills_text,
            category=req.category.value,
            available_hours=req.available_hours,
            budget_usd=req.budget_usd,
            confirm_checkpoint=req.confirm_checkpoint,
            selected_tools=req.selected_tools,
            bio=req.bio,
        )
        return exec_result.model_dump()
    except Exception:
        logger.exception("Unhandled error during agent loop execution")
        raise HTTPException(status_code=500, detail="Internal agent execution error. Check server logs.")


@app.post("/api/v1/harness/run")
def run_unified_harness(
    req: HarnessRunRequest,
    current_user: PublicUser = Security(get_current_user, scopes=["pipeline:run"]),
):
    try:
        can_approve = "memo:approve" in current_user.scopes
        response = harness_router_engine.run(req, user_id=current_user.user_id, can_approve_hitl=can_approve)
        return response.model_dump()
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc
    except Exception:
        logger.exception("Unhandled error during unified harness execution")
        raise HTTPException(status_code=500, detail="Internal harness error. Check server logs.")


@app.get("/api/v1/harness/sessions")
def list_harness_sessions(
    limit: int = 20,
    current_user: PublicUser = Security(get_current_user, scopes=["pipeline:run"]),
):
    return harness_router_engine.store.list_sessions_with_turns(user_id=current_user.user_id, limit=limit)


@app.post("/api/v1/harness/sessions/{session_id}/turns/{turn_id}/reply")
def save_harness_turn_reply(
    session_id: str,
    turn_id: str,
    req: HarnessReplyUpdateRequest,
    current_user: PublicUser = Security(get_current_user, scopes=["pipeline:run"]),
):
    updated = harness_router_engine.store.update_turn_reply(
        session_id=session_id,
        turn_id=turn_id,
        user_id=current_user.user_id,
        assistant_reply=req.assistant_reply,
        llm_model=req.llm_model,
    )
    if not updated:
        raise HTTPException(status_code=404, detail="Harness turn not found.")
    return {"saved": True, "session_id": session_id, "turn_id": turn_id}


@app.delete("/api/v1/harness/sessions/{session_id}")
def delete_harness_session(
    session_id: str,
    current_user: PublicUser = Security(get_current_user, scopes=["pipeline:run"]),
):
    deleted = harness_router_engine.store.delete_session(session_id=session_id, user_id=current_user.user_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Harness session not found.")
    return {"deleted": True, "session_id": session_id}


@app.get("/api/v1/harness/beacon")
def list_harness_beacon(
    limit: int = 25,
    current_user: PublicUser = Security(get_current_user, scopes=["pipeline:run"]),
):
    entries = harness_router_engine.beacon.list_recent(user_id=current_user.user_id, limit=limit)
    return {
        "entries": [e.model_dump() for e in entries],
        "insights": harness_router_engine.beacon.query_insights(user_id=current_user.user_id, limit=6),
    }


@app.get("/api/v1/customers")
def list_customers(
    current_user: PublicUser = Security(get_current_user, scopes=["pipeline:run"]),
):
    return harness_router_engine.store.list_customer_profiles(user_id=current_user.user_id)


@app.post("/api/v1/customers")
def upsert_customer(
    req: CustomerProfilePayload,
    current_user: PublicUser = Security(get_current_user, scopes=["pipeline:run"]),
):
    import uuid

    cid = req.customer_id or f"cust-{uuid.uuid4().hex[:10]}"
    return harness_router_engine.store.upsert_customer_profile(
        customer_id=cid,
        user_id=current_user.user_id,
        data=req.model_dump(),
    )


@app.delete("/api/v1/customers/{customer_id}")
def remove_customer(
    customer_id: str,
    current_user: PublicUser = Security(get_current_user, scopes=["pipeline:run"]),
):
    deleted = harness_router_engine.store.delete_customer_profile(
        customer_id=customer_id,
        user_id=current_user.user_id,
    )
    if not deleted:
        raise HTTPException(status_code=404, detail="Customer profile not found.")
    return {"deleted": True, "customer_id": customer_id}


@app.get("/api/v1/integrations")
def list_channel_integrations(
    current_user: PublicUser = Security(get_current_user, scopes=["pipeline:run"]),
):
    return harness_router_engine.store.list_integrations(user_id=current_user.user_id)


@app.post("/api/v1/integrations/{channel}")
def update_channel_integration(
    channel: IntegrationChannel,
    req: IntegrationTogglePayload,
    current_user: PublicUser = Security(get_current_user, scopes=["pipeline:run"]),
):
    return harness_router_engine.store.upsert_integration(
        user_id=current_user.user_id,
        channel=channel,
        enabled=req.enabled,
        handle=req.handle,
        automation_mode=req.automation_mode,
    )


@app.get("/api/v1/sales-lab/experiments")
def list_sales_experiments(
    current_user: PublicUser = Security(get_current_user, scopes=["pipeline:run"]),
):
    return harness_router_engine.store.list_sales_experiments(user_id=current_user.user_id)


@app.post("/api/v1/sales-lab/generate")
def generate_sales_experiment_script(
    req: SalesExperimentGenerateRequest,
    current_user: PublicUser = Security(get_current_user, scopes=["pipeline:run"]),
):
    customer_data: Dict[str, Any] = {}
    if req.customer_id:
        for row in harness_router_engine.store.list_customer_profiles(user_id=current_user.user_id):
            if row["customer_id"] == req.customer_id:
                customer_data = row
                break

    agent = SalesScriptGeneratorAgent()
    artifact = agent.generate(
        founder_name=req.founder_name or current_user.username or "Founder",
        customer_name=req.customer_name or customer_data.get("customer_name", ""),
        company=req.company or customer_data.get("company", ""),
        category=req.category or customer_data.get("category", "WORKFLOW_AUTOMATION"),
        pain_point=req.pain_point or customer_data.get("pain_point", ""),
        symptoms=req.symptoms or customer_data.get("symptoms", ""),
        root_cause=req.root_cause or customer_data.get("root_cause", ""),
        solution_offer=req.solution_offer or customer_data.get("solution_offer", ""),
        skills_text=req.skills_text or "python, fastapi, n8n",
        target_channel=req.target_channel,
        emoji_preset=req.emoji_preset,
        custom_emojis=req.custom_emojis,
    )
    payload = artifact.model_dump()
    payload["customer_id"] = req.customer_id
    payload["linked_customer_status"] = customer_data.get("status", "")
    return payload


@app.post("/api/v1/sales-lab/experiments")
def upsert_sales_experiment(
    req: SalesExperimentPayload,
    current_user: PublicUser = Security(get_current_user, scopes=["pipeline:run"]),
):
    import uuid

    exp_id = req.experiment_id or f"exp-{uuid.uuid4().hex[:10]}"
    return harness_router_engine.store.upsert_sales_experiment(
        experiment_id=exp_id,
        user_id=current_user.user_id,
        data=req.model_dump(),
    )


@app.delete("/api/v1/sales-lab/experiments/{experiment_id}")
def remove_sales_experiment(
    experiment_id: str,
    current_user: PublicUser = Security(get_current_user, scopes=["pipeline:run"]),
):
    deleted = harness_router_engine.store.delete_sales_experiment(
        experiment_id=experiment_id,
        user_id=current_user.user_id,
    )
    if not deleted:
        raise HTTPException(status_code=404, detail="Sales experiment not found.")
    return {"deleted": True, "experiment_id": experiment_id}


@app.get("/api/v1/authority")
def list_authority_profiles(
    current_user: PublicUser = Security(get_current_user, scopes=["pipeline:run"]),
):
    items = harness_router_engine.store.list_authority_profiles(user_id=current_user.user_id)
    return {"latest": items[0] if items else None, "items": items}


@app.post("/api/v1/authority/generate")
def generate_authority_profile(
    req: AuthorityIntakeRequest,
    current_user: PublicUser = Security(get_current_user, scopes=["pipeline:run"]),
):
    import uuid

    builder = AuthorityBuilderAgent()
    artifact = builder.build_authority(
        founder_name=req.founder_name or current_user.username or "Founder",
        mcq_answers=req.mcq_answers,
        custom_answers=req.custom_answers.model_dump(),
        category_override=req.category,
        bio_override=req.bio,
        skills_override=req.skills_text,
        available_hours_override=req.available_hours,
        budget_usd_override=req.budget_usd,
        time_horizon_override=req.time_horizon_months,
        evidence_note=req.evidence_note,
    )
    auth_id = req.authority_id or f"auth-{uuid.uuid4().hex[:10]}"
    return harness_router_engine.store.upsert_authority_profile(
        authority_id=auth_id,
        user_id=current_user.user_id,
        data=artifact.model_dump(),
    )


ROOT_DIR = Path(__file__).resolve().parent.parent.parent.parent
FRONTEND_DIR = ROOT_DIR / "frontend"
LEARNING_DIR = ROOT_DIR / "learning_module"

if LEARNING_DIR.exists():
    learning_index = LEARNING_DIR / "index.html"

    @app.get("/learning")
    @app.get("/learning/")
    @app.get("/learning-module")
    @app.get("/learning_module")
    @app.get("/learning_module/index.html")
    def serve_learning_module():
        return FileResponse(learning_index)

    app.mount("/learning", StaticFiles(directory=str(LEARNING_DIR), html=True), name="learning")
    app.mount("/learning_module", StaticFiles(directory=str(LEARNING_DIR), html=True), name="learning_module_static")

if FRONTEND_DIR.exists():
    frontend_index = FRONTEND_DIR / "index.html"

    @app.get("/")
    @app.get("/index.html")
    @app.get("/frontend")
    @app.get("/frontend/index.html")
    def serve_frontend_root():
        return FileResponse(frontend_index)

    app.mount("/", StaticFiles(directory=str(FRONTEND_DIR), html=True), name="frontend")


def start():
    env_file = Path(__file__).resolve().parents[3] / ".env"
    uvicorn.run(
        "src.agentic_os.api.app:app", host="127.0.0.1", port=8000, reload=True,
        env_file=env_file if env_file.is_file() else None,
    )


if __name__ == "__main__":
    start()
