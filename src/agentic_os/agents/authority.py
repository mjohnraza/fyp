from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field

from src.agentic_os.ingestion.contradiction import DecompositionPipeline
from src.agentic_os.ingestion.profiler import ProfilerAgent
from src.agentic_os.schemas.corpus import OutcomeCategory
from src.agentic_os.schemas.profile import (
    CapabilityCluster,
    CapabilityIntersection,
    CapabilityItem,
    ContradictionFlag,
    ProficiencyLevel,
)


ROLE_PRESETS: Dict[str, Dict[str, Any]] = {
    "STUDENT": {
        "label": "Student & Early Builder",
        "category": "DEVELOPER_TOOLING",
        "bio": "Student building practical notes, study aids, or small tools for peers",
        "skills_text": "research summaries, study guides, templates, organization",
        "buyer": "Classmates, junior learners, or study groups needing clearer guides",
        "promise": "Turn messy notes and tough concepts into simple guides people can use right away.",
    },
    "TEACHER_EDUCATOR": {
        "label": "Teacher & Educator",
        "category": "WORKFLOW_AUTOMATION",
        "bio": "Teacher or tutor helping students understand hard topics faster",
        "skills_text": "teaching, lesson planning, practice quizzes, mentoring",
        "buyer": "Students, parents, or instructors looking for better practice packs and worksheets",
        "promise": "Turn your classroom lessons and explanations into reusable practice kits and workshops.",
    },
    "CREATOR_DESIGNER": {
        "label": "Design & Content",
        "category": "DEVELOPER_TOOLING",
        "bio": "Designer or writer creating visuals, layouts, or clear brand stories",
        "skills_text": "graphic design, writing, editing, storytelling",
        "buyer": "Small founders and teams struggling to explain their work clearly",
        "promise": "Package your templates and layouts so businesses look trustworthy in hours instead of weeks.",
    },
    "SOFTWARE_DATA": {
        "label": "Software & Tech",
        "category": "WORKFLOW_AUTOMATION",
        "bio": "Builder creating automations, scripts, reports, or internal tools",
        "skills_text": "scripting, automation, spreadsheets, troubleshooting",
        "buyer": "Small teams spending too many hours on manual copy-paste tasks",
        "promise": "Replace slow manual steps with dependable checklists, scripts, and simple tools.",
    },
    "BUSINESS_OPS": {
        "label": "Operations & Coaching",
        "category": "COMPLIANCE_SECURITY",
        "bio": "Organizer or specialist keeping people, schedules, or operations on track",
        "skills_text": "client onboarding, scheduling, process checklists, communication",
        "buyer": "Busy teams losing clients because follow-ups and tasks fall through the cracks",
        "promise": "Give teams a clear repeatable playbook so every client step runs smoothly.",
    },
}

INTERSECTION_EXTRA_SKILLS: Dict[str, Dict[str, str]] = {
    "writing_clarity": {
        "label": "Clear writing and guides",
        "skills": "step-by-step guides, clear explanations",
        "angle": "Pair what you know with simple step-by-step guides so anyone can follow along.",
    },
    "templates_kits": {
        "label": "Reusable templates and checklists",
        "skills": "reusable templates, checklists",
        "angle": "Turn repeatable help into starter kits clients can use without extra hand-holding.",
    },
    "automation_tools": {
        "label": "Digital tools and spreadsheets",
        "skills": "spreadsheets, simple automation",
        "angle": "Automate repetitive prep work so buyers get faster results with fewer mistakes.",
    },
    "one_on_one": {
        "label": "Coaching and feedback",
        "skills": "live feedback, troubleshooting",
        "angle": "Combine hands-on reviews with clear feedback so learners or teams move past blockers quickly.",
    },
}

EVIDENCE_LEVEL_NOTES: Dict[str, str] = {
    "client_work": "Real work or lessons already delivered for people",
    "fixed_costly_bug": "Helped someone solve a painful problem at least once",
    "playbooks_audits": "Notes, worksheets, or guides others still rely on",
    "skills_ready": "Ready to offer a free small test to gather your first win",
}

CHANNEL_FIT_NOTES: Dict[str, str] = {
    "direct_outreach": "Direct messages on WhatsApp, Gmail, or LinkedIn",
    "teardowns": "Short helpful examples shared on Reddit, Substack, or LinkedIn",
    "referrals": "Word-of-mouth introductions from peers, classmates, or colleagues",
    "starter_kit": "A simple free starter checklist or sample preview",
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
    """Turns written answers and MCQ choices from any user (student, teacher, creator, developer) into Capability Intersections."""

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

        role_written = str(custom.get("role_summary") or "").strip()
        target_buyer_written = str(custom.get("target_buyer_custom") or "").strip()
        custom_focus_txt = str(custom.get("q1_focus_custom") or "").strip()
        custom_pair_txt = str(custom.get("q2_pair_custom") or "").strip()
        custom_proof_txt = str(custom.get("q3_proof_custom") or "").strip()
        custom_channel_txt = str(custom.get("q4_channel_custom") or "").strip()

        raw_focus_mcq = (answers.get("q1_focus") or "").strip().upper()
        combined_written = f"{role_written} {custom_focus_txt} {custom_pair_txt}".lower()

        if raw_focus_mcq:
            focus_key = raw_focus_mcq
        elif any(k in combined_written for k in ("teach", "tutor", "professor", "lecturer", "school", "math", "lesson", "class")):
            focus_key = "TEACHER_EDUCATOR"
        elif any(k in combined_written for k in ("student", "college", "university", "undergrad", "grad", "homework", "exam")):
            focus_key = "STUDENT"
        elif any(k in combined_written for k in ("design", "figma", "canva", "art", "video", "edit", "write", "copy", "brand", "ui", "ux")):
            focus_key = "CREATOR_DESIGNER"
        elif any(k in combined_written for k in ("python", "react", "next", "api", "sql", "code", "software", "data", "script", "automation", "dev")):
            focus_key = "SOFTWARE_DATA"
        elif any(k in combined_written for k in ("ops", "admin", "manage", "schedule", "coach", "consult", "sales", "finance", "hr")):
            focus_key = "BUSINESS_OPS"
        else:
            focus_key = "CUSTOM"

        # Support general role keys, custom written personas, and legacy OutcomeCategory keys cleanly
        preset = ROLE_PRESETS.get(focus_key)
        if preset is None:
            preset = {
                "WORKFLOW_AUTOMATION": ROLE_PRESETS["SOFTWARE_DATA"],
                "DATA_ETL_PIPELINES": ROLE_PRESETS["SOFTWARE_DATA"],
                "COMPLIANCE_SECURITY": ROLE_PRESETS["BUSINESS_OPS"],
                "DEVELOPER_TOOLING": ROLE_PRESETS["CREATOR_DESIGNER"],
            }.get(
                focus_key,
                {
                    "label": role_written or "Independent Builder",
                    "category": "WORKFLOW_AUTOMATION",
                    "bio": f"{role_written}: {custom_focus_txt}" if role_written and custom_focus_txt else (role_written or custom_focus_txt or "Builder solving practical problems with repeatable guides"),
                    "skills_text": custom_focus_txt or "problem solving, clear guides, checklists",
                    "buyer": target_buyer_written or "People facing slow or confusing everyday tasks",
                    "promise": "Turn what you know best into simple, helpful tools and guides.",
                },
            )

        raw_cat = category_override or preset["category"]
        try:
            cat_enum = OutcomeCategory(raw_cat)
        except Exception:
            cat_enum = OutcomeCategory.WORKFLOW_AUTOMATION

        pair_key = (answers.get("q2_pair") or "").strip()
        pair_meta = INTERSECTION_EXTRA_SKILLS.get(
            pair_key,
            INTERSECTION_EXTRA_SKILLS.get("writing_clarity"),
        )

        evidence_key = (answers.get("q3_proof") or ("client_work" if custom_proof_txt else "skills_ready")).strip()
        channel_key = (answers.get("q4_channel") or "direct_outreach").strip()
        hours_key = (answers.get("q5_hours") or "15").strip()
        budget_key = (answers.get("q6_budget") or "lean_0_200").strip()

        custom_hours = custom.get("q5_hours_custom")
        custom_budget = custom.get("q6_budget_custom")
        custom_horizon = custom.get("q6_horizon_custom")

        hours = (
            float(available_hours_override)
            if available_hours_override is not None
            else (float(custom_hours) if custom_hours is not None else HOURS_MAP.get(hours_key, 15.0))
        )
        default_budget, default_horizon = BUDGET_HORIZON_MAP.get(budget_key, (150.0, 3))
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

        # Respect what THIS user wrote above any generic preset
        domain_label = role_written or preset["label"]
        bio = (bio_override or "").strip() or (
            f"{role_written}: {custom_focus_txt}" if role_written and custom_focus_txt else (custom_focus_txt or role_written or preset["bio"])
        )

        raw_primary = skills_override or custom_focus_txt or preset["skills_text"]
        raw_secondary = custom_pair_txt or pair_meta["skills"]
        primary_tokens = [s.strip() for s in raw_primary.replace(";", ",").split(",") if s.strip()]
        secondary_tokens = [s.strip() for s in raw_secondary.replace(";", ",").split(",") if s.strip()]

        merged_skills: List[str] = []
        for s in [*primary_tokens, *secondary_tokens]:
            if s.lower() not in [m.lower() for m in merged_skills]:
                merged_skills.append(s)
        skills_text = ", ".join(merged_skills[:10])

        profiler = ProfilerAgent()
        decomp_pipeline = DecompositionPipeline()

        profile = profiler.parse_profile(
            founder_name=founder_name.strip() or "Founder",
            bio=bio,
            skills_text=skills_text,
            available_hours=hours,
            budget_usd=budget,
            time_horizon_months=horizon,
            industry=domain_label,
        )

        # Ensure non-technical / written skills (student, teacher, artist, coach, anyone) become real Capabilities
        existing_lower = {c.name.lower() for c in profile.capabilities}
        for tok in primary_tokens:
            if not any(tok.lower() in ex for ex in existing_lower):
                profile.capabilities.append(
                    CapabilityItem(
                        name=tok[:1].upper() + tok[1:],
                        category=f"Core Domain ({domain_label})",
                        proficiency=ProficiencyLevel.ADVANCED,
                        proof=custom_proof_txt or "Provided by user during onboarding",
                        years_experience=1.0,
                    )
                )
                existing_lower.add(tok.lower())

        for tok in secondary_tokens:
            if not any(tok.lower() in ex for ex in existing_lower):
                profile.capabilities.append(
                    CapabilityItem(
                        name=tok[:1].upper() + tok[1:],
                        category="Paired Strength",
                        proficiency=ProficiencyLevel.INTERMEDIATE,
                        proof="Paired capability selected by user",
                        years_experience=1.0,
                    )
                )
                existing_lower.add(tok.lower())

        decomp = decomp_pipeline.process(profile)

        target_buyers = target_buyer_written or preset["buyer"]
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
                "title": "1. Skills & Strengths (What you bring)",
                "detected_skills": [c.name for c in profile.capabilities],
                "cluster_count": len(decomp.clusters),
                "intersection_count": len(decomp.intersections),
            },
            "context": {
                "title": "2. Background & Buyers (Who you help)",
                "role": bio,
                "market_category": domain_label,
                "target_buyers": target_buyers,
                "preferred_channel": channel_summary,
            },
            "constraints": {
                "title": "3. Weekly Time & Budget",
                "hours_per_week": hours,
                "budget_usd": budget,
                "time_horizon_months": horizon,
                "feasibility_flags": len(decomp.contradictions),
            },
            "evidence": {
                "title": "4. Proof Today",
                "readiness": evidence_summary,
                "verification_status": (
                    "Backed by real work or examples"
                    if custom_proof_txt or evidence_key in ("client_work", "fixed_costly_bug")
                    else "Ready for a quick first test to gather public proof"
                ),
            },
        }

        fig2_handoff_stages = [
            {
                "stage": "Your Inputs",
                "status": "Done",
                "detail": f"Collected {len(merged_skills)} skills, {hours:g}h/wk, ${budget:g} budget, {horizon}mo.",
            },
            {
                "stage": "Skill Grouping",
                "status": "Done",
                "detail": f"Organized into {len(profile.capabilities)} skills across {len(decomp.clusters)} groups.",
            },
            {
                "stage": "Skill Intersections",
                "status": "Done",
                "detail": f"Found {len(decomp.intersections)} unique combinations from your background.",
            },
            {
                "stage": "Realism Check",
                "status": "Attention" if decomp.contradictions else "Clear",
                "detail": (
                    f"{len(decomp.contradictions)} scope note(s) flagged based on your hours and budget."
                    if decomp.contradictions
                    else "Your time, budget, and timeline fit together smoothly."
                ),
            },
            {
                "stage": "Workspace Ready",
                "status": "Ready",
                "detail": f"Workspace pre-filled for {domain_label}.",
            },
        ]

        name_label = founder_name.strip() or "Founder"
        pair_label = custom_pair_txt or pair_meta["label"]
        authority_title = f"{domain_label} · {pair_label}"
        promise_line = (
            f"Combines {', '.join(primary_tokens[:3])} with {pair_label.lower()} to help {target_buyers.lower()}."
        )
        authority_statement = (
            f"{name_label} brings {bio}. "
            f"{promise_line} "
            f"Proof today: {evidence_summary}."
        )

        return AuthorityProfileArtifact(
            authority_title=authority_title,
            authority_statement=authority_statement,
            founder_name=name_label,
            category=cat_enum.value,
            category_label=domain_label,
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
