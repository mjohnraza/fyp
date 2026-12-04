from __future__ import annotations

import time
import uuid
from typing import Any, Dict, List, Optional

from src.agentic_os.harness.beacon import AgentBeaconLogger
from src.agentic_os.harness.protocol import (
    HarnessEvent,
    HarnessRunRequest,
    HarnessRunResponse,
    HitlToolNotice,
)
from src.agentic_os.harness.store import HarnessStore
from src.agentic_os.harness.switch_router import SwitchIntentRouter
from src.agentic_os.orchestrator.pipeline import MasterOrchestrator
from src.agentic_os.runtime.skill_agents import OpportunityCoordinatorAgent
from src.agentic_os.runtime.tool_registry import ToolRegistry
from src.agentic_os.schemas.corpus import OutcomeCategory


class UnifiedHarnessRouter:
    """HarnessRouter (UHP) + Switch + Agent-Beacon + InsForge unified execution harness.

    - Routes greetings/questions away from rigid profile intake into conversational chat (`puter_chat`).
    - Enforces server-side Human-in-the-Loop gating (`AWAITING_HITL` / `DECLINED`) before running HITL tools.
    - Persists sessions, turns, and outputs in SQLite (`HarnessStore`) and logs JSONL telemetry (`AgentBeaconLogger`).
    """

    def __init__(
        self,
        orchestrator: Optional[MasterOrchestrator] = None,
        store: Optional[HarnessStore] = None,
        beacon: Optional[AgentBeaconLogger] = None,
        intent_router: Optional[SwitchIntentRouter] = None,
    ):
        self.orchestrator = orchestrator or MasterOrchestrator()
        self.store = store or HarnessStore()
        self.beacon = beacon or AgentBeaconLogger()
        self.intent_router = intent_router or SwitchIntentRouter()

    def _inspect_hitl_tools(self, selected_tools: List[str], attach_mcp: bool) -> List[HitlToolNotice]:
        if not selected_tools:
            return []
        registry = ToolRegistry(attach_mcp=attach_mcp)
        try:
            notices: List[HitlToolNotice] = []
            for name in selected_tools:
                tool = registry.get_tool(name)
                if tool and tool.requires_human_in_the_loop:
                    notices.append(
                        HitlToolNotice(
                            name=tool.name,
                            source=tool.source,
                            reason=tool.hitl_reason or "Requires explicit founder confirmation before running.",
                        )
                    )
            return notices
        finally:
            registry.close()

    def run(self, req: HarnessRunRequest, user_id: str, can_approve_hitl: bool = True) -> HarnessRunResponse:
        started = time.perf_counter()
        task_id = f"task-{uuid.uuid4().hex[:10]}"
        session_id = req.session_id or f"sess-{uuid.uuid4().hex[:10]}"
        turn_id = req.turn_id or f"turn-{uuid.uuid4().hex[:10]}"

        existing_sess = self.store.get_session(session_id, user_id)
        prior_skills = (existing_sess or {}).get("skills_context", "")

        routing = self.intent_router.route(
            message=req.message,
            skills_text=req.skills_text,
            selected_tools=req.selected_tools,
            target_harness=req.target_harness,
            has_prior_session_context=bool(existing_sess),
        )
        events: List[HarnessEvent] = [
            HarnessEvent(
                stage="switch_routing",
                status="ROUTED",
                detail=routing.reason,
                harness=routing.selected_harness,
                latency_ms=int((time.perf_counter() - started) * 1000),
            )
        ]

        beacon_context = self.beacon.query_insights(
            user_id=user_id,
            category=req.category.value,
            limit=4,
        )
        effective_skills = (req.skills_text or prior_skills or req.message).strip()
        session_title = (
            existing_sess["title"]
            if existing_sess
            else (req.message[:42] + ("..." if len(req.message) > 42 else ""))
        )
        self.store.upsert_session(
            session_id=session_id,
            user_id=user_id,
            title=session_title,
            category=req.category.value,
            skills_context=effective_skills if routing.detected_skills else prior_skills,
        )

        # 1. Explicit Human-in-the-Loop Decline
        if req.hitl_decision == "decline":
            latency = int((time.perf_counter() - started) * 1000)
            events.append(
                HarnessEvent(
                    stage="hitl_gate",
                    status="DECLINED",
                    detail="Founder declined Human-in-the-Loop execution. Zero tools executed.",
                    harness=routing.selected_harness,
                    latency_ms=latency,
                )
            )
            preamble = "Execution declined at the Human-in-the-Loop gate. No tools or assets were generated."
            self.store.upsert_turn(
                turn_id=turn_id,
                session_id=session_id,
                user_id=user_id,
                user_message=req.message,
                selected_harness=routing.selected_harness,
                status="DECLINED",
                routing=routing.model_dump(),
                selected_tools=req.selected_tools,
                hitl_decision="decline",
                assistant_reply=preamble,
            )
            self.beacon.record(
                session_id=session_id,
                turn_id=turn_id,
                user_id=user_id,
                harness=routing.selected_harness,
                intent=routing.intent,
                category=req.category.value,
                tools_invoked=[],
                hitl_decision="decline",
                outcome_status="DECLINED",
                latency_ms=latency,
                distilled_pattern=f"HITL declined for tools {req.selected_tools} in {req.category.value}.",
            )
            return HarnessRunResponse(
                task_id=task_id,
                session_id=session_id,
                turn_id=turn_id,
                status="DECLINED",
                selected_harness=routing.selected_harness,
                routing=routing,
                requires_client_llm=False,
                events=events,
                assistant_preamble=preamble,
                beacon_context=beacon_context,
            )

        approved = req.confirm_checkpoint or req.hitl_decision == "approve"

        # 2. Pre-execution server-side HITL gate when HITL tools are requested without approval
        hitl_notices = self._inspect_hitl_tools(req.selected_tools, attach_mcp=req.attach_mcp)
        if hitl_notices and not approved:
            latency = int((time.perf_counter() - started) * 1000)
            events.append(
                HarnessEvent(
                    stage="hitl_gate",
                    status="AWAITING_HITL",
                    detail=f"Paused before executing HITL tools: {', '.join(n.name for n in hitl_notices)}.",
                    harness=routing.selected_harness,
                    latency_ms=latency,
                )
            )
            preamble = (
                "Human-in-the-Loop confirmation required before processing: "
                + ", ".join(f"@{n.name}" for n in hitl_notices)
                + "."
            )
            self.store.upsert_turn(
                turn_id=turn_id,
                session_id=session_id,
                user_id=user_id,
                user_message=req.message,
                selected_harness=routing.selected_harness,
                status="AWAITING_HITL",
                routing=routing.model_dump(),
                selected_tools=req.selected_tools,
                hitl_decision="pending",
            )
            return HarnessRunResponse(
                task_id=task_id,
                session_id=session_id,
                turn_id=turn_id,
                status="AWAITING_HITL",
                selected_harness=routing.selected_harness,
                routing=routing,
                requires_client_llm=False,
                hitl_pending_tools=hitl_notices,
                events=events,
                assistant_preamble=preamble,
                beacon_context=beacon_context,
            )

        if approved and not can_approve_hitl:
            raise PermissionError("Missing 'memo:approve' scope to approve Human-in-the-Loop execution.")

        # 3. Conversational Handoff (`puter_chat`) — answers greetings & Q&A cleanly
        if routing.selected_harness == "puter_chat":
            latency = int((time.perf_counter() - started) * 1000)
            events.append(
                HarnessEvent(
                    stage="puter_handoff",
                    status="CHAT_HANDOFF",
                    detail="Handed turn to Puter.js conversational LLM with Beacon session context.",
                    harness="puter_chat",
                    latency_ms=latency,
                )
            )
            preamble = (
                f"Hello {req.founder_name}! I'm your Agentic Entrepreneur OS co-founder. "
                "Share your technical skills (for example: `python, fastapi, n8n`), type `@` to load tools like `@generate_image`, "
                "or ask any question about buyer obstacles and compounding productized offers."
                if routing.intent == "greeting"
                else ""
            )
            self.store.upsert_turn(
                turn_id=turn_id,
                session_id=session_id,
                user_id=user_id,
                user_message=req.message,
                selected_harness="puter_chat",
                status="CHAT_HANDOFF",
                routing=routing.model_dump(),
                selected_tools=req.selected_tools,
                hitl_decision=req.hitl_decision,
                assistant_reply=preamble,
            )
            self.beacon.record(
                session_id=session_id,
                turn_id=turn_id,
                user_id=user_id,
                harness="puter_chat",
                intent=routing.intent,
                category=req.category.value,
                outcome_status="CHAT_HANDOFF",
                latency_ms=latency,
                distilled_pattern=f"Conversational {routing.intent} handled cleanly without false intake failure.",
            )
            return HarnessRunResponse(
                task_id=task_id,
                session_id=session_id,
                turn_id=turn_id,
                status="CHAT_HANDOFF",
                selected_harness="puter_chat",
                routing=routing,
                requires_client_llm=True,
                events=events,
                assistant_preamble=preamble,
                beacon_context=beacon_context,
            )

        # 4. MCP ReAct Agent Harness
        if routing.selected_harness == "mcp_react_agent":
            coordinator = OpportunityCoordinatorAgent(attach_mcp=req.attach_mcp, use_llm=req.use_llm)
            exec_result = coordinator.run(
                founder_name=req.founder_name,
                skills_text=effective_skills,
                category=req.category.value,
                available_hours=req.available_hours,
                budget_usd=req.budget_usd,
                confirm_checkpoint=approved,
                selected_tools=req.selected_tools or None,
                bio=req.bio,
            )
            agent_dict = exec_result.model_dump()
            latency = int((time.perf_counter() - started) * 1000)
            tools_ran = [t.tool_name for t in exec_result.traces if t.tool_name]
            events.append(
                HarnessEvent(
                    stage="mcp_react_agent",
                    status=exec_result.status,
                    detail=exec_result.final_summary,
                    harness="mcp_react_agent",
                    latency_ms=latency,
                )
            )
            self.store.upsert_turn(
                turn_id=turn_id,
                session_id=session_id,
                user_id=user_id,
                user_message=req.message,
                selected_harness="mcp_react_agent",
                status="COMPLETED",
                routing=routing.model_dump(),
                selected_tools=req.selected_tools,
                hitl_decision="approve" if approved else req.hitl_decision,
                agent_result=agent_dict,
            )
            self.beacon.record(
                session_id=session_id,
                turn_id=turn_id,
                user_id=user_id,
                harness="mcp_react_agent",
                intent=routing.intent,
                category=req.category.value,
                tools_invoked=tools_ran,
                hitl_decision="approve" if approved else req.hitl_decision,
                outcome_status=exec_result.status,
                latency_ms=latency,
                distilled_pattern=f"MCP agent invoked {tools_ran} in {req.category.value} -> {exec_result.status}.",
            )
            return HarnessRunResponse(
                task_id=task_id,
                session_id=session_id,
                turn_id=turn_id,
                status="COMPLETED",
                selected_harness="mcp_react_agent",
                routing=routing,
                requires_client_llm=True,
                events=events,
                assistant_preamble=exec_result.final_summary,
                beacon_context=beacon_context,
                agent_result=agent_dict,
            )

        # 5. Deterministic 13-Agent Opportunity Pipeline Harness
        result = self.orchestrator.run_pipeline(
            founder_name=req.founder_name,
            bio=req.bio,
            skills_text=effective_skills,
            category=OutcomeCategory(req.category),
            available_hours=req.available_hours,
            budget_usd=req.budget_usd,
            time_horizon_months=req.time_horizon_months,
            confirm_checkpoint=approved,
        )
        memo_obj = result.get("founder_decision_memo")
        scorecard_obj = result.get("scorecard")
        pipeline_dict: Dict[str, Any] = {
            "status": result["status"],
            "run_log": result["run_log"],
            "profile": result["profile"].model_dump(),
            "decomposition": result["decomposition"].model_dump(),
            "scorecard": scorecard_obj.model_dump() if scorecard_obj else None,
            "value_diagnosis": result["value_diagnosis"].model_dump() if result.get("value_diagnosis") else None,
            "product_suite": result["product_suite"].model_dump() if result.get("product_suite") else None,
            "human_checkpoint": result["human_checkpoint"].model_dump() if result.get("human_checkpoint") else None,
            "founder_decision_memo": memo_obj.model_dump() if memo_obj else None,
            "optimization_audit": result.get("optimization_audit", {}),
            "from_cache": result.get("from_cache", False),
        }
        latency = int((time.perf_counter() - started) * 1000)
        new_title = (
            scorecard_obj.opportunity_name
            if scorecard_obj
            else (memo_obj.primary_opportunity_title if memo_obj else session_title)
        )
        self.store.upsert_session(
            session_id=session_id,
            user_id=user_id,
            title=new_title,
            category=req.category.value,
            skills_context=effective_skills,
        )
        self.store.upsert_turn(
            turn_id=turn_id,
            session_id=session_id,
            user_id=user_id,
            user_message=req.message,
            selected_harness="opportunity_pipeline",
            status="COMPLETED",
            routing=routing.model_dump(),
            selected_tools=req.selected_tools,
            hitl_decision="approve" if approved else req.hitl_decision,
            pipeline_result=pipeline_dict,
        )
        pattern = (
            f"Pipeline scored {scorecard_obj.opportunity_name} at {scorecard_obj.composite_score:.1f}/100 ({result['status']})."
            if scorecard_obj
            else f"Pipeline finished with {result['status']} in {req.category.value}."
        )
        self.beacon.record(
            session_id=session_id,
            turn_id=turn_id,
            user_id=user_id,
            harness="opportunity_pipeline",
            intent=routing.intent,
            category=req.category.value,
            hitl_decision="approve" if approved else None,
            outcome_status=result["status"],
            latency_ms=latency,
            distilled_pattern=pattern,
        )
        events.append(
            HarnessEvent(
                stage="opportunity_pipeline",
                status=result["status"],
                detail=pattern,
                harness="opportunity_pipeline",
                latency_ms=latency,
            )
        )
        return HarnessRunResponse(
            task_id=task_id,
            session_id=session_id,
            turn_id=turn_id,
            status="COMPLETED",
            selected_harness="opportunity_pipeline",
            routing=routing,
            requires_client_llm=True,
            events=events,
            assistant_preamble=pattern,
            beacon_context=beacon_context,
            pipeline_result=pipeline_dict,
        )
