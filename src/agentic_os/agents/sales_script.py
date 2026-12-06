from typing import Dict, List, Optional
from pydantic import BaseModel, Field

from src.agentic_os.agents.product_suite import ProductSuiteGenerationAgent
from src.agentic_os.extraction.obstacle_chain import BuyerObstacleChainExtractor
from src.agentic_os.ingestion.contradiction import DecompositionPipeline
from src.agentic_os.ingestion.profiler import ProfilerAgent
from src.agentic_os.retrieval.retriever import MarketEvidenceRetriever
from src.agentic_os.schemas.corpus import OutcomeCategory


EMOJI_PRESETS: Dict[str, Dict[str, str]] = {
    "pain_mirror": {
        "label": "🎯 Pain Mirror",
        "lead": "🎯",
        "accent": "⚡",
        "asset": "🛠️",
        "heart": "💖",
        "cta": "👉",
    },
    "founder_story": {
        "label": "🚀 Founder Story",
        "lead": "🚀",
        "accent": "💡",
        "asset": "📦",
        "heart": "✨",
        "cta": "🔗",
    },
    "social_proof": {
        "label": "📈 Outcome Proof",
        "lead": "📈",
        "accent": "✅",
        "asset": "💎",
        "heart": "🤝",
        "cta": "🔥",
    },
    "curiosity_spark": {
        "label": "🔍 Curiosity Spark",
        "lead": "🔍",
        "accent": "💬",
        "asset": "🧩",
        "heart": "🔥",
        "cta": "✉️",
    },
    "heart_service": {
        "label": "💖 Serve & Gift",
        "lead": "💖",
        "accent": "🎁",
        "asset": "⚙️",
        "heart": "🌟",
        "cta": "🙌",
    },
}

CHANNEL_TIPS: Dict[str, Dict[str, str]] = {
    "whatsapp": {
        "tone": "Direct, conversational 3-beat voice-note energy (< 95 words)",
        "fit": "Lead with the customer's exact pain phrase in line 1, drop a 1-click preview link, end with a low-friction yes/no question.",
    },
    "instagram": {
        "tone": "Visual & warm DM opener + carousel/reel bridge (< 75 words)",
        "fit": "Reference something specific from their workflow or story, mirror the symptom cleanly, offer the free starter audit kit.",
    },
    "telegram": {
        "tone": "Fast technical builder-to-builder note (< 90 words)",
        "fit": "Show the concrete schema/asset architecture upfront and offer a sandbox preview link.",
    },
    "gmail": {
        "tone": "Structured Problem -> Root Cause -> Compounding Asset email (< 140 words)",
        "fit": "Short pattern-interrupt subject line with 1–2 emojis, scannable bullets, and zero calendar-link pressure on email #1.",
    },
    "substack": {
        "tone": "Editorial teardown + actionable digital kit CTA",
        "fit": "Turn the buyer's symptom chain into a mini narrative breakdown linking to the self-serve playbook.",
    },
    "reddit": {
        "tone": "Zero-fluff peer troubleshooting breakdown",
        "fit": "Diagnose the root cause openly first, then share the reusable checklist/tool without hard selling.",
    },
    "linkedin": {
        "tone": "Executive benchmark note + repeatable asset hook (< 115 words)",
        "fit": "Anchor on recovered margin/hours through a repeatable internal system rather than hired manual labor.",
    },
}


class SalesScriptArtifact(BaseModel):
    experiment_title: str
    customer_name: str = "Target Buyer"
    company: str = ""
    category: str = "WORKFLOW_AUTOMATION"
    target_channel: str = "whatsapp"
    emoji_preset: str = "pain_mirror"
    custom_emojis: str = "🎯 ⚡ 🛠️"
    recommended_tone: str
    hook_variant_a: str
    hook_variant_b: str
    full_sales_script: str
    call_to_action: str
    objection_handlers: Dict[str, str] = Field(default_factory=dict)
    asset_positioning: str
    channel_fit_note: str
    skills_used: List[str] = Field(default_factory=list)


class SalesScriptGeneratorAgent:
    """Generates Sales Emoji Experiments and Power-4 compounding-asset sales scripts."""

    def generate(
        self,
        founder_name: str = "Founder",
        customer_name: str = "",
        company: str = "",
        category: str = "WORKFLOW_AUTOMATION",
        pain_point: str = "",
        symptoms: str = "",
        root_cause: str = "",
        solution_offer: str = "",
        skills_text: str = "python, fastapi, n8n",
        target_channel: str = "whatsapp",
        emoji_preset: str = "pain_mirror",
        custom_emojis: str = "",
    ) -> SalesScriptArtifact:
        try:
            cat_enum = OutcomeCategory(category)
        except Exception:
            cat_enum = OutcomeCategory.WORKFLOW_AUTOMATION

        channel_key = (target_channel or "whatsapp").strip().lower()
        if channel_key not in CHANNEL_TIPS:
            channel_key = "whatsapp"

        preset_key = (emoji_preset or "pain_mirror").strip().lower()
        palette = EMOJI_PRESETS.get(preset_key, EMOJI_PRESETS["pain_mirror"])

        custom_tokens = [tok for tok in (custom_emojis or "").split() if tok.strip()]
        lead_em = custom_tokens[0] if len(custom_tokens) >= 1 else palette["lead"]
        accent_em = custom_tokens[1] if len(custom_tokens) >= 2 else palette["accent"]
        asset_em = custom_tokens[2] if len(custom_tokens) >= 3 else palette["asset"]
        cta_em = custom_tokens[3] if len(custom_tokens) >= 4 else palette["cta"]
        emoji_strip = " ".join([lead_em, accent_em, asset_em])

        profiler = ProfilerAgent()
        decomp = DecompositionPipeline()
        retriever = MarketEvidenceRetriever()
        extractor = BuyerObstacleChainExtractor()
        suite_agent = ProductSuiteGenerationAgent()

        profile = profiler.parse_profile(founder_name or "Founder", "Technical builder", skills_text or "python, fastapi, n8n")
        decomp_res = decomp.process(profile)
        evidence = retriever.retrieve_for_category(cat_enum)
        chain = extractor.extract_chain(cat_enum, evidence)
        intersection = decomp_res.intersections[0] if decomp_res.intersections else None
        suite = suite_agent.generate_suite(cat_enum.value, chain, intersection)

        skills_used = [s.name for s in profile.capabilities][:6]
        buyer_label = customer_name.strip() or "there"
        company_tag = f" at {company.strip()}" if company.strip() else ""

        obstacles = chain.ordered_obstacles or []
        core_pain = pain_point.strip() or (
            obstacles[0].description
            if obstacles
            else "fragile manual ops slowing down customer delivery"
        )
        obs_symptoms = symptoms.strip() or (
            obstacles[0].failure_mode
            if obstacles
            else "repeated firefighting, brittle handoffs, and silent SLA misses"
        )
        underlying_root = root_cause.strip() or (
            obstacles[1].label
            if len(obstacles) > 1
            else (obstacles[0].label if obstacles else "disconnected workflow state without deterministic guardrails")
        )
        asset_name = solution_offer.strip() or suite.core_offer.title
        tier1_lead = suite.lead_magnet.title

        hook_a = f"{lead_em} Quick question for {buyer_label}{company_tag}: still losing hours to {core_pain.rstrip('.')}?"
        hook_b = (
            f"{asset_em} We packaged {asset_name} so teams fix '{underlying_root.rstrip('.')}' "
            f"once {accent_em} — zero retainers or extra headcount."
        )

        asset_positioning = (
            f"Compounding Digital Asset (Power 4): '{asset_name}' + free starter diagnostic '{tier1_lead}' "
            f"built once using {', '.join(skills_used[:3]) or 'automation engineering'} and deployed repeatedly across buyers."
        )

        if channel_key == "gmail":
            body_lines = [
                f"Subject: {lead_em} Fixing {core_pain[:52].rstrip('.')} without manual busywork {accent_em}",
                "",
                f"Hi {buyer_label},",
                "",
                f"{lead_em} Notice teams{company_tag} keep running into {obs_symptoms.rstrip('.')} whenever volume spikes.",
                f"Most workarounds only patch the surface — the real bottleneck is {underlying_root.rstrip('.')}.",
                "",
                f"{asset_em} Instead of selling hours, we built {asset_name}: a self-contained asset (plus a 5-minute '{tier1_lead}' starter kit) that resolves this automatically.",
                "",
                f"{cta_em} Want me to send over the interactive preview built around {core_pain[:60].rstrip('.')}? No call needed to look.",
            ]
        else:
            body_lines = [
                f"Hey {buyer_label}! {lead_em}",
                "",
                f"Saw how frustrating {core_pain.rstrip('.')} gets{company_tag} — especially when {obs_symptoms.rstrip('.')} starts piling up {accent_em}.",
                f"Under the hood it usually comes down to {underlying_root.rstrip('.')}.",
                "",
                f"I turned the fix into a reusable kit ({asset_name}) {asset_em} — you keep the asset rather than paying for ongoing manual hours.",
                "",
                f"{cta_em} Want the quick '{tier1_lead}' preview link tailored to your setup?",
            ]

        full_script = "\n".join(body_lines)
        cta_line = f"{cta_em} Reply 'ASSET' (or drop the single messiest workflow step) and I'll send the '{tier1_lead}' preview kit."

        objection_handlers = {
            "price": (
                f"{asset_em} Because '{asset_name}' is a reusable productized asset rather than endless hourly billing, "
                f"start with the free '{tier1_lead}' diagnostic first — pay only if the ROI telemetry proves itself in week 1."
            ),
            "diy": (
                f"{lead_em} Your team can absolutely wire this internally — the kit simply hands you the tested schema, "
                f"guardrails, and failure recovery patterns upfront so you skip months of trial-and-error."
            ),
            "timing": (
                f"{accent_em} Takes zero migration downtime: we validate against a read-only snapshot using '{tier1_lead}' "
                f"in 10 minutes before touching production workflows."
            ),
        }

        channel_meta = CHANNEL_TIPS[channel_key]
        exp_title = f"{lead_em} {asset_name} · {channel_key.title()} Script ({buyer_label})"

        return SalesScriptArtifact(
            experiment_title=exp_title,
            customer_name=customer_name.strip() or "Target Buyer",
            company=company.strip(),
            category=cat_enum.value,
            target_channel=channel_key,
            emoji_preset=preset_key,
            custom_emojis=emoji_strip,
            recommended_tone=channel_meta["tone"],
            hook_variant_a=hook_a,
            hook_variant_b=hook_b,
            full_sales_script=full_script,
            call_to_action=cta_line,
            objection_handlers=objection_handlers,
            asset_positioning=asset_positioning,
            channel_fit_note=channel_meta["fit"],
            skills_used=skills_used,
        )
