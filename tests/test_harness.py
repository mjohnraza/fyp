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
