from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field

from src.agentic_os.ingestion.contradiction import DecompositionPipeline
from src.agentic_os.ingestion.profiler import ProfilerAgent
from src.agentic_os.schemas.corpus import OutcomeCategory
from src.agentic_os.schemas.profile import (
    CapabilityCluster,
    CapabilityIntersection,
    ContradictionFlag,
)


CATEGORY_PRESETS: Dict[str, Dict[str, Any]] = {
    "WORKFLOW_AUTOMATION": {
        "label": "Workflow automation",
        "bio": "Senior backend engineer experienced in internal APIs and B2B workflow automation",
        "skills_text": "python, fastapi, n8n, docker, postgresql, webhooks",
        "buyer": "Operations leads tired of manual handoffs between tools",
        "promise": "Turn repetitive weekly copy-paste work into reliable background automations.",
    },
    "DATA_ETL_PIPELINES": {
        "label": "Data & ETL pipelines",
        "bio": "Data engineer focused on reliable pipelines, reporting warehouses, and messy CSV cleanup",
        "skills_text": "sql, dbt, python, airflow, postgresql, etl",
        "buyer": "Teams stuck waiting days for manual spreadsheets and broken reports",
        "promise": "Give teams clean daily numbers without manual CSV cleanup.",
    },
    "COMPLIANCE_SECURITY": {
        "label": "Compliance & security",
        "bio": "Security and cloud engineer focused on access controls, audit prep, and safe infrastructure",
        "skills_text": "soc2, iam, terraform, aws, docker, python",
        "buyer": "Growing software companies preparing for enterprise security reviews",
        "promise": "Cut security questionnaire delays with reusable audit checklists and cloud guardrails.",
    },
    "DEVELOPER_TOOLING": {
        "label": "Developer tooling",
        "bio": "Platform engineer building CLIs, internal SDKs, and fast release pipelines",
        "skills_text": "typescript, cli, sdk, ci/cd, docker, python",
        "buyer": "Engineering teams losing release hours to slow scripts and fragile builds",
        "promise": "Package repetitive engineering tasks into one clean CLI or starter kit.",
    },
}

INTERSECTION_EXTRA_SKILLS: Dict[str, Dict[str, str]] = {
    "apis_webhooks": {
        "label": "APIs and background workers",
        "skills": "fastapi, webhooks, rag",
        "angle": "Combine API orchestration with reliable error recovery so automations keep running overnight.",
    },
    "data_reports": {
        "label": "Data cleanup and reporting",
        "skills": "sql, etl, postgresql",
        "angle": "Pair clean data tables with workflow triggers so buyers see real numbers right away.",
    },
    "security_guardrails": {
        "label": "Access control and audit logs",
        "skills": "soc2, iso, docker",
        "angle": "Add permission checks and clear logs so cautious buyers feel safe adopting your system.",
    },
    "self_serve_kits": {
        "label": "Self-serve setup kits and CLIs",
        "skills": "typescript, docker, llm",
        "angle": "Package your code as a starter kit buyers can install and inspect without a long call.",
    },
}

EVIDENCE_LEVEL_NOTES: Dict[str, str] = {
    "client_work": "Working projects already built for employers or past clients",
    "fixed_costly_bug": "Solved a real expensive failure or slow manual job at least once",
    "playbooks_audits": "Existing technical notes, checklists, or team training material",
    "skills_ready": "Strong core skills ready for a small first buyer pilot",
}

CHANNEL_FIT_NOTES: Dict[str, str] = {
    "direct_outreach": "WhatsApp, LinkedIn, or Gmail messages replying to real complaints",
    "teardowns": "Short written breakdowns on Substack, Reddit, or LinkedIn",
    "referrals": "Warm introductions from engineers and managers you worked with",
    "starter_kit": "Simple one-page diagnostic preview that lets buyers test safely",
}

HOURS_MAP: Dict[str, float] = {
    "5_10": 8.0,
    "15": 15.0,
    "25_35": 30.0,
    "40_plus": 40.0,
}

BUDGET_HORIZON_MAP: Dict[str, tuple[float, int]] = {
    "lean_0_200": (150.0, 3),
    "steady_500": (500.0, 6),
    "commit_2000": (2000.0, 9),
    "scale_5000": (5000.0, 12),
}


class AuthorityProfileArtifact(BaseModel):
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
    custom_answers: Dict[str, Any] = Field(default_factory=dict)
    intake_breakdown: Dict[str, Any] = Field(default_factory=dict)
    capability_clusters: List[CapabilityCluster] = Field(default_factory=list)
    capability_intersections: List[CapabilityIntersection] = Field(default_factory=list)
    contradictions: List[ContradictionFlag] = Field(default_factory=list)
    fig2_handoff_stages: List[Dict[str, str]] = Field(default_factory=list)
    confidence_score: float = 0.85


class AuthorityBuilderAgent:
    """Turns MCQ intake choices and custom typed inputs into structured Capability Intersections & Intake Breakdown."""

    def build_authority(
        self,
        founder_name: str = "Founder",
        mcq_answers: Optional[Dict[str, str]] = None,
        custom_answers: Optional[Dict[str, Any]] = None,
        category_override: Optional[str] = None,
        bio_override: Optional[str] = None,
        skills_override: Optional[str] = None,
        available_hours_override: Optional[float] = None,
        budget_usd_override: Optional[float] = None,
        time_horizon_override: Optional[int] = None,
        evidence_note: str = "",
    ) -> AuthorityProfileArtifact:
        answers = dict(mcq_answers or {})
        custom = dict(custom_answers or {})

        focus_key = category_override or answers.get("q1_focus", "WORKFLOW_AUTOMATION")
        try:
            cat_enum = OutcomeCategory(focus_key)
        except Exception:
            cat_enum = OutcomeCategory.WORKFLOW_AUTOMATION
        preset = CATEGORY_PRESETS.get(cat_enum.value, CATEGORY_PRESETS["WORKFLOW_AUTOMATION"])

        pair_key = answers.get("q2_pair", "apis_webhooks")
        pair_meta = INTERSECTION_EXTRA_SKILLS.get(pair_key, INTERSECTION_EXTRA_SKILLS["apis_webhooks"])

        evidence_key = answers.get("q3_proof", "client_work")
        channel_key = answers.get("q4_channel", "direct_outreach")
        hours_key = answers.get("q5_hours", "15")
        budget_key = answers.get("q6_budget", "steady_500")

        custom_hours = custom.get("q5_hours_custom")
        custom_budget = custom.get("q6_budget_custom")
        custom_horizon = custom.get("q6_horizon_custom")

        hours = (
            float(available_hours_override)
            if available_hours_override is not None
            else (float(custom_hours) if custom_hours is not None else HOURS_MAP.get(hours_key, 15.0))
        )
        default_budget, default_horizon = BUDGET_HORIZON_MAP.get(budget_key, (500.0, 6))
        budget = (
            float(budget_usd_override)
            if budget_usd_override is not None
            else (float(custom_budget) if custom_budget is not None else default_budget)
        )
        horizon = (
            int(time_horizon_override)
            if time_horizon_override is not None
            else (int(custom_horizon) if custom_horizon is not None else default_horizon)
        )

        custom_focus_txt = str(custom.get("q1_focus_custom") or "").strip()
        custom_pair_txt = str(custom.get("q2_pair_custom") or "").strip()
        custom_proof_txt = str(custom.get("q3_proof_custom") or "").strip()
        custom_channel_txt = str(custom.get("q4_channel_custom") or "").strip()

        bio = (bio_override or "").strip() or (custom_focus_txt if custom_focus_txt else preset["bio"])
        raw_base_skills = skills_override or (custom_focus_txt if custom_focus_txt else preset["skills_text"])
        raw_pair_skills = custom_pair_txt if custom_pair_txt else pair_meta["skills"]
        base_skills = [s.strip() for s in raw_base_skills.replace(";", ",").split(",") if s.strip()]
        extra_skills = [s.strip() for s in raw_pair_skills.replace(";", ",").split(",") if s.strip()]
        merged_skills: List[str] = []
        for s in [*base_skills, *extra_skills]:
            if s.lower() not in [m.lower() for m in merged_skills]:
                merged_skills.append(s)
        skills_text = ", ".join(merged_skills[:8])

        profiler = ProfilerAgent()
        decomp_pipeline = DecompositionPipeline()

        profile = profiler.parse_profile(
            founder_name=founder_name.strip() or "Founder",
            bio=bio,
            skills_text=skills_text,
            available_hours=hours,
            budget_usd=budget,
            time_horizon_months=horizon,
            industry=preset["label"],
        )
        decomp = decomp_pipeline.process(profile)

        # Build explicit 4-part Intake Breakdown (Capability, Context, Constraints, Evidence)
        evidence_summary = (
            evidence_note.strip()
            or custom_proof_txt
            or EVIDENCE_LEVEL_NOTES.get(evidence_key, EVIDENCE_LEVEL_NOTES["client_work"])
        )
        channel_summary = custom_channel_txt or CHANNEL_FIT_NOTES.get(
            channel_key, CHANNEL_FIT_NOTES["direct_outreach"]
        )

        intake_breakdown: Dict[str, Any] = {
            "capability": {
                "title": "1. Capability (What you can build)",
                "detected_skills": [c.name for c in profile.capabilities],
                "cluster_count": len(decomp.clusters),
                "intersection_count": len(decomp.intersections),
            },
            "context": {
                "title": "2. Context (Who you help and where)",
                "role": bio,
                "market_category": preset["label"],
                "target_buyers": preset["buyer"],
                "preferred_channel": channel_summary,
            },
            "constraints": {
                "title": "3. Constraints (Realistic weekly limits)",
                "hours_per_week": hours,
                "budget_usd": budget,
                "time_horizon_months": horizon,
                "feasibility_flags": len(decomp.contradictions),
            },
            "evidence": {
                "title": "4. Evidence (Proof you have today)",
                "readiness": evidence_summary,
                "verification_status": (
                    "Strong starter proof from past builds"
                    if evidence_key in ("client_work", "fixed_costly_bug")
                    else "Start with one small free diagnostic audit to gather public proof"
                ),
            },
        }

        fig2_handoff_stages = [
            {
                "stage": "Profile Input",
                "status": "Done",
                "detail": f"Collected {len(merged_skills)} skills, {hours:g}h/wk, ${budget:g} budget, {horizon}mo.",
            },
            {
                "stage": "Decomposition Agent",
                "status": "Done",
                "detail": f"Parsed {len(profile.capabilities)} structured capabilities from your background.",
            },
            {
                "stage": "Clustering Agent",
                "status": "Done",
                "detail": f"Grouped skills into {len(decomp.clusters)} domain clusters.",
            },
            {
                "stage": "Intersection Miner",
                "status": "Done",
                "detail": f"Found {len(decomp.intersections)} harder-to-copy skill combinations.",
            },
            {
                "stage": "Contradiction Checker",
                "status": "Attention" if decomp.contradictions else "Clear",
                "detail": (
                    f"Flagged {len(decomp.contradictions)} time/budget mismatch(es) for realistic scoping."
                    if decomp.contradictions
                    else "Hours, budget, and timeline fit cleanly together."
                ),
            },
            {
                "stage": "Final Handoff",
                "status": "Ready",
                "detail": "Ready to pre-fill Founder Workspace with validated profile and intersections.",
            },
        ]

        # Plain humanized Authority positioning (no AI cliches, no dashes)
        name_label = founder_name.strip() or "Founder"
        pair_label = custom_pair_txt or pair_meta["label"]
        authority_title = f"{preset['label']} Specialist ({pair_label})"
        authority_statement = (
            f"{name_label} helps {preset['buyer'].lower()}. "
            f"{preset['promise']} {pair_meta['angle']} "
            f"Proof today: {evidence_summary.lower()}."
        )

        return AuthorityProfileArtifact(
            authority_title=authority_title,
            authority_statement=authority_statement,
            founder_name=name_label,
            category=cat_enum.value,
            category_label=preset["label"],
            bio=bio,
            skills_text=skills_text,
            available_hours=hours,
            budget_usd=budget,
            time_horizon_months=horizon,
            mcq_answers=answers,
            custom_answers=custom,
            intake_breakdown=intake_breakdown,
            capability_clusters=decomp.clusters,
            capability_intersections=decomp.intersections,
            contradictions=decomp.contradictions,
            fig2_handoff_stages=fig2_handoff_stages,
            confidence_score=decomp.confidence_score,
        )
