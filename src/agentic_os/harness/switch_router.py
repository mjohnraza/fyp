import re
from typing import List, Optional

from src.agentic_os.harness.protocol import HarnessTarget, IntentClassification
from src.agentic_os.ingestion.profiler import ProfilerAgent

_GREETING_PATTERN = re.compile(
    r"^(?:hi+|hello+|hey+|salam+|assalam[a-z\s]*|good\s+(?:morning|afternoon|evening)|"
    r"howdy|yo|greetings|thanks?|thank\s+you|ok(?:ay)?|cool|nice)[!.\s,?]*$",
    re.IGNORECASE,
)

_QUESTION_STARTERS = (
    "what ",
    "why ",
    "how ",
    "who ",
    "when ",
    "where ",
    "which ",
    "can you",
    "could you",
    "explain ",
    "tell me",
    "summarize",
    "compare ",
    "help",
)


class SwitchIntentRouter:
    """Switch-inspired multi-harness intent router.

    Prevents casual greetings or follow-up questions (e.g. 'hello') from failing
    through deterministic skill intake, routing them cleanly to conversational LLM
    chat while sending capability stacks to the 13-agent pipeline or MCP agent.
    """

    def __init__(self):
        self._profiler = ProfilerAgent()

    def _extract_known_skills(self, text: str) -> List[str]:
        cleaned = re.sub(r"@[a-zA-Z0-9_-]+", "", text or "").strip()
        if not cleaned:
            return []
        tokens = [t.strip().lower() for t in re.split(r"[,;\n]+", cleaned) if t.strip()]
        recognized: List[str] = []
        # Check ProfilerAgent known keyword map + common automation/AI/data tokens
        known_vocab = set(self._profiler.SKILL_KEYWORD_MAP.keys()) | {
            "ai",
            "ai automation",
            "automation",
            "machine learning",
            "ml",
            "airflow",
            "dbt",
            "snowflake",
            "aws",
            "terraform",
            "iam",
            "webhooks",
            "api",
            "apis",
            "sdk",
            "cli",
            "node",
            "nextjs",
            "pandas",
        }
        lower_text = cleaned.lower()
        for kw in known_vocab:
            if re.search(rf"\b{re.escape(kw)}\b", lower_text):
                recognized.append(kw)
        # Also detect comma-separated technical terms (2+ tokens when user lists skills explicitly)
        if len(tokens) >= 2 and all(len(t.split()) <= 4 for t in tokens):
            for tok in tokens:
                if tok not in recognized:
                    recognized.append(tok)
        return recognized

    def route(
        self,
        message: str,
        skills_text: str = "",
        selected_tools: Optional[List[str]] = None,
        target_harness: HarnessTarget = "auto",
        has_prior_session_context: bool = False,
    ) -> IntentClassification:
        tools = [t.strip() for t in (selected_tools or []) if t.strip()]
        msg = (message or "").strip()
        lower = msg.lower()
        detected = self._extract_known_skills(f"{msg}, {skills_text}" if skills_text and skills_text != msg else msg)

        # Explicit user selection when NOT 'auto' (still guard casual greetings if pipeline had empty skills)
        if tools:
            return IntentClassification(
                intent="tool_execution",
                selected_harness="mcp_react_agent",
                confidence=0.98,
                reason=f"Explicitly loaded tool(s): {', '.join('@' + t for t in tools)}.",
                detected_skills=detected,
            )

        if target_harness == "puter_chat":
            return IntentClassification(
                intent="greeting" if _GREETING_PATTERN.match(msg) else "question",
                selected_harness="puter_chat",
                confidence=0.99,
                reason="Explicit Chat (Puter.js) harness selected.",
                detected_skills=detected,
            )

        if _GREETING_PATTERN.match(msg):
            return IntentClassification(
                intent="greeting",
                selected_harness="puter_chat",
                confidence=0.97,
                reason="Conversational greeting detected — routed to Puter.js LLM chat instead of deterministic intake.",
                detected_skills=[],
            )

        if target_harness == "mcp_react_agent":
            return IntentClassification(
                intent="tool_execution",
                selected_harness="mcp_react_agent",
                confidence=0.95,
                reason="MCP ReAct Agent harness selected.",
                detected_skills=detected,
            )

        if target_harness == "opportunity_pipeline":
            # Even in pipeline mode, if there are zero detectable skills and it reads like a conversational question
            # in an existing thread, protect the user from spurious LOW_CONFIDENCE_ESCALATED loops.
            if not detected and (msg.endswith("?") or lower.startswith(_QUESTION_STARTERS)) and has_prior_session_context:
                return IntentClassification(
                    intent="question",
                    selected_harness="puter_chat",
                    confidence=0.86,
                    reason="Follow-up question with no new skill intake — answered conversationally against session context.",
                    detected_skills=[],
                )
            return IntentClassification(
                intent="opportunity_discovery",
                selected_harness="opportunity_pipeline",
                confidence=0.92,
                reason="13-Agent Opportunity Pipeline selected.",
                detected_skills=detected,
            )

        # target_harness == "auto": smart Switch classification
        is_question = msg.endswith("?") or lower.startswith(_QUESTION_STARTERS)
        if detected:
            return IntentClassification(
                intent="opportunity_discovery",
                selected_harness="opportunity_pipeline",
                confidence=0.91,
                reason=f"Detected technical skills ({', '.join(detected[:4])}) — routed to 13-Agent Pipeline + Puter synthesis.",
                detected_skills=detected,
            )

        if is_question or len(msg.split()) <= 5:
            return IntentClassification(
                intent="question",
                selected_harness="puter_chat",
                confidence=0.85,
                reason="Conversational prompt without skill list — routed to Puter.js LLM chat.",
                detected_skills=[],
            )

        return IntentClassification(
            intent="opportunity_discovery",
            selected_harness="opportunity_pipeline",
            confidence=0.72,
            reason="Longer founder description — routed to 13-Agent Opportunity Pipeline.",
            detected_skills=detected,
        )
