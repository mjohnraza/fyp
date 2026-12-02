import pytest
from src.agentic_os.schemas.corpus import OutcomeCategory
from src.agentic_os.orchestrator.pipeline import MasterOrchestrator


def test_master_orchestrator_full_run():
    orchestrator = MasterOrchestrator()

    result = orchestrator.run_pipeline(
        founder_name="Hamza",
        bio="Full-stack engineer building AI systems and ETL pipelines",
        skills_text="python, fastapi, docker, postgresql, n8n, rag",
        category=OutcomeCategory.WORKFLOW_AUTOMATION,
        available_hours=15.0,
        budget_usd=500.0,
        confirm_checkpoint=True
    )

    assert result["status"] == "COMPLETED"
    assert len(result["run_log"]) >= 8
    assert result["confidence_report"].composite_confidence >= 0.70
    assert result["scorecard"].composite_score >= 70.0
    assert result["founder_decision_memo"].memo_id.startswith("MEMO-")
    assert result["human_checkpoint"].user_confirmed is True


def test_checkpoint_gating():
    orchestrator = MasterOrchestrator()

    # Run without confirming checkpoint
    result = orchestrator.run_pipeline(
        founder_name="Sara",
        bio="Data Analyst transitioning to automation",
        skills_text="python, sql, etl",
        category=OutcomeCategory.DATA_ETL_ANALYTICS,
        available_hours=12.0,
        budget_usd=300.0,
        confirm_checkpoint=False
    )

    assert result["status"] == "AWAITING_HUMAN_CHECKPOINT"
    assert result["human_checkpoint"].user_confirmed is False
    assert len(result["human_checkpoint"].key_assumptions_to_verify) == 3


def test_repeated_analyses_keep_tool_loop_detection_per_run():
    orchestrator = MasterOrchestrator()
    inputs = {
        "founder_name": "Founder",
        "bio": "Automation engineer with FastAPI background",
        "skills_text": "python, fastapi, n8n, docker",
        "category": OutcomeCategory.WORKFLOW_AUTOMATION,
    }

    scores = []
    for hours in range(10, 17):
        result = orchestrator.run_pipeline(**inputs, available_hours=hours)
        assert result["from_cache"] is False
        assert result["optimization_audit"]["layer4_tool_optimization"]["total_tool_calls_monitored"] == 1
        assert result["optimization_audit"]["layer7_guardrails_report"]["steps_executed"] == 8
        scores.append(result["scorecard"].composite_score)

    repeated = orchestrator.run_pipeline(**inputs, available_hours=16)
    assert repeated["from_cache"] is True
    assert repeated["scorecard"].composite_score == scores[-1]
    assert len(set(scores)) == len(scores)


def test_cache_keeps_decomposition_bound_to_the_current_profile():
    orchestrator = MasterOrchestrator()
    profile_inputs = {"bio": "Developer", "skills_text": "python, n8n"}
    first = orchestrator.run_pipeline("First Founder", **profile_inputs)
    second = orchestrator.run_pipeline("Second Founder", **profile_inputs)
    repeated = orchestrator.run_pipeline("First Founder", **profile_inputs)

    assert repeated["from_cache"] is True
    assert first["from_cache"] is False
    assert first["profile"].id != second["profile"].id
    assert first["decomposition"].profile_id == first["profile"].id
    assert second["decomposition"].profile_id == second["profile"].id


def test_memo_and_checkpoint_use_the_same_budget_cap():
    result = MasterOrchestrator().run_pipeline(
        "Founder", "Automation engineer", "python, fastapi, n8n", budget_usd=80.0, confirm_checkpoint=True,
    )

    assert result["status"] == "COMPLETED"
    assert "$12.00" in result["human_checkpoint"].kelly_sizing_advice
    assert "$12.00" in result["founder_decision_memo"].first_validation_experiment
