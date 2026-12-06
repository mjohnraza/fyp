from pathlib import Path
from fastapi.testclient import TestClient

from src.agentic_os.api.app import app
from src.agentic_os.harness import (
    AgentBeaconLogger,
    HarnessRunRequest,
    HarnessStore,
    SwitchIntentRouter,
    UnifiedHarnessRouter,
)


def test_switch_intent_router_classifications():
    router = SwitchIntentRouter()

    greeting = router.route(message="hello", target_harness="auto")
    assert greeting.intent == "greeting"
    assert greeting.selected_harness == "puter_chat"

    discovery = router.route(message="python, fastapi, n8n, docker", target_harness="auto")
    assert discovery.intent == "opportunity_discovery"
    assert discovery.selected_harness == "opportunity_pipeline"

    tool_call = router.route(
        message="generate an offer image",
        selected_tools=["generate_image"],
        target_harness="auto",
    )
    assert tool_call.intent == "tool_execution"
    assert tool_call.selected_harness == "mcp_react_agent"


def test_unified_harness_greeting_hitl_store_and_beacon(tmp_path: Path):
    store = HarnessStore(path=tmp_path / "harness.db")
    beacon = AgentBeaconLogger(path=tmp_path / "beacon.jsonl")
    engine = UnifiedHarnessRouter(store=store, beacon=beacon)

    # 1. Greeting should NOT trigger LOW_CONFIDENCE_ESCALATED
    greet_res = engine.run(
        HarnessRunRequest(
            session_id="sess-test-1",
            turn_id="turn-greet",
            message="hello",
            founder_name="Ahmed",
            target_harness="auto",
        ),
        user_id="usr-test",
    )
    assert greet_res.status == "CHAT_HANDOFF"
    assert greet_res.selected_harness == "puter_chat"
    assert greet_res.pipeline_result is None
    assert "Hello Ahmed" in greet_res.assistant_preamble

    # 2. HITL tool must block before processing when unapproved
    hitl_wait = engine.run(
        HarnessRunRequest(
            session_id="sess-test-1",
            turn_id="turn-hitl",
            message="create offer visual",
            skills_text="python, fastapi, n8n",
            selected_tools=["generate_image"],
            confirm_checkpoint=False,
        ),
        user_id="usr-test",
    )
    assert hitl_wait.status == "AWAITING_HITL"
    assert hitl_wait.agent_result is None
    assert [t.name for t in hitl_wait.hitl_pending_tools] == ["generate_image"]

    # 3. Decline stops execution cleanly
    declined = engine.run(
        HarnessRunRequest(
            session_id="sess-test-1",
            turn_id="turn-hitl",
            message="create offer visual",
            skills_text="python, fastapi, n8n",
            selected_tools=["generate_image"],
            hitl_decision="decline",
        ),
        user_id="usr-test",
    )
    assert declined.status == "DECLINED"
    assert declined.agent_result is None

    # 4. Approve executes @generate_image and records Beacon insight + SQLite state
    approved = engine.run(
        HarnessRunRequest(
            session_id="sess-test-1",
            turn_id="turn-hitl-ok",
            message="create offer visual",
            skills_text="python, fastapi, n8n",
            selected_tools=["generate_image"],
            hitl_decision="approve",
        ),
        user_id="usr-test",
    )
    assert approved.status == "COMPLETED"
    assert approved.agent_result is not None
    assert "generate_image" in approved.agent_result["collected_outputs"]

    sessions = store.list_sessions_with_turns(user_id="usr-test")
    assert len(sessions) == 1
    assert len(sessions[0]["turns"]) == 3

    entries = beacon.list_recent(user_id="usr-test")
    assert len(entries) >= 3
    assert any(e.hitl_decision == "decline" for e in entries)
    assert any("generate_image" in e.tools_invoked for e in entries)


def test_harness_api_endpoints_end_to_end():
    client = TestClient(app)
    token = client.post(
        "/api/v1/auth/token",
        data={"username": "ahmed@nu.edu.pk", "password": "founder123"},
    ).json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # Greeting via /api/v1/harness/run
    r_hello = client.post(
        "/api/v1/harness/run",
        json={"message": "hello", "founder_name": "Ahmed", "target_harness": "auto"},
        headers=headers,
    )
    assert r_hello.status_code == 200
    d_hello = r_hello.json()
    assert d_hello["status"] == "CHAT_HANDOFF"
    assert d_hello["selected_harness"] == "puter_chat"

    # Save client Puter reply back into SQLite HarnessStore
    r_reply = client.post(
        f"/api/v1/harness/sessions/{d_hello['session_id']}/turns/{d_hello['turn_id']}/reply",
        json={"assistant_reply": "Hi Ahmed! Share your skills to start.", "llm_model": "Puter.js Default"},
        headers=headers,
    )
    assert r_reply.status_code == 200
    assert r_reply.json()["saved"] is True

    r_beacon = client.get("/api/v1/harness/beacon", headers=headers)
    assert r_beacon.status_code == 200
    assert len(r_beacon.json()["entries"]) >= 1

    # Serve Your Customers CRM CRUD endpoints
    r_cust_post = client.post(
        "/api/v1/customers",
        json={
            "customer_id": "cust-test-1",
            "customer_name": "Sara Ali",
            "company": "FinSync Ops",
            "role": "Head of Operations",
            "contact": "sara@finsync.io",
            "category": "WORKFLOW_AUTOMATION",
            "pain_point": "Losing enterprise leads when Zapier sync silently fails overnight.",
            "symptoms": "10+ hrs/week manual CSV reconciliation and delayed replies.",
            "root_cause": "Lack of idempotent retry queue and schema validation alerts.",
            "solution_offer": "Done-For-You Self-Healing Workflow Engine ($1,497 + $399/mo).",
            "status": "Diagnosing",
        },
        headers=headers,
    )
    assert r_cust_post.status_code == 200
    assert r_cust_post.json()["customer_name"] == "Sara Ali"

    r_cust_list = client.get("/api/v1/customers", headers=headers)
    assert r_cust_list.status_code == 200
    assert any(c["customer_id"] == "cust-test-1" for c in r_cust_list.json())

    r_cust_del = client.delete("/api/v1/customers/cust-test-1", headers=headers)
    assert r_cust_del.status_code == 200
    assert r_cust_del.json()["deleted"] is True

    # Integrations module endpoints for all 7 outreach channels
    r_int_list = client.get("/api/v1/integrations", headers=headers)
    assert r_int_list.status_code == 200
    channels = [c["channel"] for c in r_int_list.json()]
    assert channels == ["whatsapp", "instagram", "telegram", "gmail", "substack", "reddit", "linkedin"]

    r_int_on = client.post(
        "/api/v1/integrations/whatsapp",
        json={"enabled": True, "handle": "+923001234567", "automation_mode": "future_auto"},
        headers=headers,
    )
    assert r_int_on.status_code == 200
    assert r_int_on.json()["enabled"] is True
    assert r_int_on.json()["handle"] == "+923001234567"

    # Sales Page Lab generation & persistence endpoints
    r_sales_gen = client.post(
        "/api/v1/sales-lab/generate",
        json={
            "founder_name": "Ahmed",
            "customer_name": "Sara Ali",
            "company": "FinSync Ops",
            "category": "WORKFLOW_AUTOMATION",
            "pain_point": "Losing enterprise leads when Zapier sync silently fails overnight.",
            "symptoms": "10+ hrs/week manual CSV reconciliation.",
            "root_cause": "Lack of idempotent retry queue.",
            "solution_offer": "Self-Healing Workflow Asset Kit",
            "skills_text": "python, fastapi, n8n",
            "target_channel": "whatsapp",
            "emoji_preset": "pain_mirror",
            "custom_emojis": "🎯 ⚡ 🛠️",
        },
        headers=headers,
    )
    assert r_sales_gen.status_code == 200
    gen_body = r_sales_gen.json()
    assert "🎯" in gen_body["hook_variant_a"]
    assert "Self-Healing Workflow Asset Kit" in gen_body["full_sales_script"]
    assert "price" in gen_body["objection_handlers"]

    r_sales_save = client.post(
        "/api/v1/sales-lab/experiments",
        json={
            "experiment_id": "exp-test-1",
            "experiment_title": gen_body["experiment_title"],
            "customer_name": "Sara Ali",
            "company": "FinSync Ops",
            "category": "WORKFLOW_AUTOMATION",
            "target_channel": "whatsapp",
            "emoji_preset": "pain_mirror",
            "custom_emojis": gen_body["custom_emojis"],
            "active_variant": "A",
            "hook_variant_a": gen_body["hook_variant_a"],
            "hook_variant_b": gen_body["hook_variant_b"],
            "full_sales_script": gen_body["full_sales_script"],
            "call_to_action": gen_body["call_to_action"],
            "objection_handlers": gen_body["objection_handlers"],
            "asset_positioning": gen_body["asset_positioning"],
            "channel_fit_note": gen_body["channel_fit_note"],
            "recommended_tone": gen_body["recommended_tone"],
            "skills_used": gen_body["skills_used"],
        },
        headers=headers,
    )
    assert r_sales_save.status_code == 200
    assert r_sales_save.json()["experiment_id"] == "exp-test-1"

    r_sales_list = client.get("/api/v1/sales-lab/experiments", headers=headers)
    assert r_sales_list.status_code == 200
    assert any(e["experiment_id"] == "exp-test-1" for e in r_sales_list.json())

    r_sales_del = client.delete("/api/v1/sales-lab/experiments/exp-test-1", headers=headers)
    assert r_sales_del.status_code == 200
    assert r_sales_del.json()["deleted"] is True


def test_sales_script_tool_hitl_registration():
    from src.agentic_os.runtime.tool_registry import ToolRegistry

    reg = ToolRegistry(attach_mcp=True)
    tool = reg.get_tool("generate_sales_script")
    assert tool is not None
    assert tool.requires_human_in_the_loop is True

    out = reg.execute(
        "generate_sales_script",
        {
            "founder_name": "Ahmed",
            "customer_name": "Bilal",
            "category": "WORKFLOW_AUTOMATION",
            "pain_point": "Manual invoice reconciliation delays cashflow",
            "skills_text": "python, fastapi, n8n",
            "target_channel": "linkedin",
            "emoji_preset": "founder_story",
        },
    )
    assert out["target_channel"] == "linkedin"
    assert "🚀" in out["hook_variant_a"]
    assert "hourly" not in out["asset_positioning"].lower()


def test_authority_intake_and_intersections():
    client = TestClient(app)
    token = client.post(
        "/api/v1/auth/token",
        data={"username": "ahmed@nu.edu.pk", "password": "founder123"},
    ).json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    res = client.post(
        "/api/v1/authority/generate",
        json={
            "founder_name": "Ahmed",
            "mcq_answers": {
                "q1_focus": "WORKFLOW_AUTOMATION",
                "q2_pair": "data_reports",
                "q3_proof": "client_work",
                "q4_channel": "direct_outreach",
                "q5_hours": "15",
                "q6_budget": "steady_500",
            },
            "custom_answers": {
                "q1_focus_custom": "python, fastapi, docker",
                "q2_pair_custom": "postgresql, etl",
                "q3_proof_custom": "Built automated invoicing pipeline for a clinic",
                "q4_channel_custom": "WhatsApp and Gmail",
                "q5_hours_custom": 12.0,
                "q6_budget_custom": 300.0,
                "q6_horizon_custom": 4,
            },
        },
        headers=headers,
    )
    assert res.status_code == 200
    body = res.json()
    assert body["category"] == "WORKFLOW_AUTOMATION"
    assert body["available_hours"] == 12.0
    assert body["budget_usd"] == 300.0
    assert body["time_horizon_months"] == 4
    assert body["custom_answers"]["q1_focus_custom"] == "python, fastapi, docker"
    assert set(body["intake_breakdown"].keys()) == {"capability", "context", "constraints", "evidence"}
    assert len(body["capability_clusters"]) >= 1
    assert len(body["capability_intersections"]) >= 1
    assert len(body["fig2_handoff_stages"]) >= 5

    # Test non-technical persona (Teacher) parses freeform skills into clusters & intersections
    t_res = client.post(
        "/api/v1/authority/generate",
        json={
            "founder_name": "Sara",
            "mcq_answers": {"q1_focus": "TEACHER_EDUCATOR", "q2_pair": "templates_kits"},
            "custom_answers": {
                "role_summary": "High School Math Teacher",
                "q1_focus_custom": "algebra tutoring, lesson planning, worksheets",
                "q2_pair_custom": "study guides, parent updates",
            },
        },
        headers=headers,
    )
    assert t_res.status_code == 200
    t_body = t_res.json()
    assert "High School Math Teacher" in t_body["authority_title"]
    assert len(t_body["capability_intersections"]) >= 1

    list_res = client.get("/api/v1/authority", headers=headers)
    assert list_res.status_code == 200
    assert list_res.json()["latest"]["authority_id"] == t_body["authority_id"]
