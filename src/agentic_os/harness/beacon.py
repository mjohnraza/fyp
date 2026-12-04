from __future__ import annotations

import json
import os
from datetime import datetime, timezone
from pathlib import Path
from typing import List, Optional

from src.agentic_os.harness.protocol import HarnessBeaconEntry


def _default_beacon_path() -> Path:
    custom = os.environ.get("AGENTIC_OS_BEACON_PATH")
    if custom:
        return Path(custom)
    root = Path(__file__).resolve().parent.parent.parent.parent
    return root / ".data" / "harness_beacon.jsonl"


class AgentBeaconLogger:
    """Asymptote-Labs/agent-beacon inspired durable local-first telemetry & memory layer.

    Appends JSONL trace entries across harnesses (puter_chat, mcp_react_agent,
    opportunity_pipeline) and distills cross-harness insights for future turns.
    """

    def __init__(self, path: Optional[Path] = None):
        self.path = path or _default_beacon_path()
        self.path.parent.mkdir(parents=True, exist_ok=True)

    def record(
        self,
        session_id: str,
        turn_id: str,
        user_id: str,
        harness: str,
        intent: str,
        category: str,
        outcome_status: str,
        tools_invoked: Optional[List[str]] = None,
        hitl_decision: Optional[str] = None,
        latency_ms: int = 0,
        distilled_pattern: str = "",
    ) -> HarnessBeaconEntry:
        entry = HarnessBeaconEntry(
            timestamp=datetime.now(timezone.utc).isoformat(),
            session_id=session_id,
            turn_id=turn_id,
            user_id=user_id,
            harness=harness,
            intent=intent,
            category=category,
            tools_invoked=list(tools_invoked or []),
            hitl_decision=hitl_decision,
            outcome_status=outcome_status,
            latency_ms=latency_ms,
            distilled_pattern=distilled_pattern,
        )
        with self.path.open("a", encoding="utf-8") as handle:
            handle.write(entry.model_dump_json() + "\n")
        return entry

    def list_recent(
        self,
        user_id: Optional[str] = None,
        category: Optional[str] = None,
        limit: int = 20,
    ) -> List[HarnessBeaconEntry]:
        if not self.path.exists():
            return []
        entries: List[HarnessBeaconEntry] = []
        with self.path.open("r", encoding="utf-8") as handle:
            for line in handle:
                raw = line.strip()
                if not raw:
                    continue
                try:
                    item = HarnessBeaconEntry.model_validate(json.loads(raw))
                    if user_id and item.user_id != user_id:
                        continue
                    if category and item.category != category:
                        continue
                    entries.append(item)
                except Exception:
                    continue
        return list(reversed(entries[-limit:]))

    def query_insights(self, user_id: str, category: Optional[str] = None, limit: int = 5) -> List[str]:
        recent = self.list_recent(user_id=user_id, category=category, limit=limit * 2)
        insights: List[str] = []
        for entry in recent:
            if entry.distilled_pattern and entry.distilled_pattern not in insights:
                insights.append(entry.distilled_pattern)
            if len(insights) >= limit:
                break
        return insights
