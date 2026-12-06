from __future__ import annotations

import json
import os
import sqlite3
from contextlib import closing, contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional


def _default_harness_db_path() -> Path:
    custom = os.environ.get("AGENTIC_OS_HARNESS_DB")
    if custom:
        return Path(custom)
    root = Path(__file__).resolve().parent.parent.parent.parent
    return root / ".data" / "harness.sqlite3"


class HarnessStore:
    """InsForge-inspired SQLite state, session, turn, and artifact persistence store."""

    def __init__(self, path: Optional[Path] = None):
        self.path = path or _default_harness_db_path()
        self.path.parent.mkdir(parents=True, exist_ok=True)
        with self.connect() as db:
            db.executescript(
                """
                CREATE TABLE IF NOT EXISTS harness_sessions (
                    session_id TEXT PRIMARY KEY,
                    user_id TEXT NOT NULL,
                    title TEXT NOT NULL,
                    category TEXT NOT NULL,
                    skills_context TEXT NOT NULL DEFAULT '',
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );
                CREATE INDEX IF NOT EXISTS idx_harness_sessions_user ON harness_sessions(user_id, updated_at DESC);

                CREATE TABLE IF NOT EXISTS harness_turns (
                    turn_id TEXT PRIMARY KEY,
                    session_id TEXT NOT NULL REFERENCES harness_sessions(session_id) ON DELETE CASCADE,
                    user_id TEXT NOT NULL,
                    user_message TEXT NOT NULL,
                    selected_harness TEXT NOT NULL,
                    status TEXT NOT NULL,
                    routing_json TEXT NOT NULL,
                    selected_tools_json TEXT NOT NULL,
                    hitl_decision TEXT,
                    pipeline_json TEXT,
                    agent_json TEXT,
                    assistant_reply TEXT NOT NULL DEFAULT '',
                    llm_model TEXT NOT NULL DEFAULT '',
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );
                CREATE INDEX IF NOT EXISTS idx_harness_turns_session ON harness_turns(session_id, created_at ASC);

                CREATE TABLE IF NOT EXISTS customer_profiles (
                    customer_id TEXT PRIMARY KEY,
                    user_id TEXT NOT NULL,
                    customer_name TEXT NOT NULL,
                    company TEXT NOT NULL DEFAULT '',
                    role TEXT NOT NULL DEFAULT '',
                    contact TEXT NOT NULL DEFAULT '',
                    category TEXT NOT NULL DEFAULT 'WORKFLOW_AUTOMATION',
                    pain_point TEXT NOT NULL,
                    symptoms TEXT NOT NULL DEFAULT '',
                    root_cause TEXT NOT NULL DEFAULT '',
                    solution_offer TEXT NOT NULL DEFAULT '',
                    status TEXT NOT NULL DEFAULT 'Discovery',
                    interest_stage TEXT NOT NULL DEFAULT 'Considering',
                    before_obstacle TEXT NOT NULL DEFAULT '',
                    during_obstacle TEXT NOT NULL DEFAULT '',
                    after_obstacle TEXT NOT NULL DEFAULT '',
                    capability_relief TEXT NOT NULL DEFAULT '',
                    notes TEXT NOT NULL DEFAULT '',
                    source_turn_id TEXT,
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );
                CREATE INDEX IF NOT EXISTS idx_customer_profiles_user ON customer_profiles(user_id, updated_at DESC);

                CREATE TABLE IF NOT EXISTS channel_integrations (
                    user_id TEXT NOT NULL,
                    channel TEXT NOT NULL,
                    enabled INTEGER NOT NULL DEFAULT 0,
                    handle TEXT NOT NULL DEFAULT '',
                    automation_mode TEXT NOT NULL DEFAULT 'future_auto',
                    updated_at TEXT NOT NULL,
                    PRIMARY KEY (user_id, channel)
                );

                CREATE TABLE IF NOT EXISTS sales_experiments (
                    experiment_id TEXT PRIMARY KEY,
                    user_id TEXT NOT NULL,
                    customer_id TEXT,
                    experiment_title TEXT NOT NULL,
                    customer_name TEXT NOT NULL DEFAULT '',
                    company TEXT NOT NULL DEFAULT '',
                    category TEXT NOT NULL DEFAULT 'WORKFLOW_AUTOMATION',
                    target_channel TEXT NOT NULL DEFAULT 'whatsapp',
                    emoji_preset TEXT NOT NULL DEFAULT 'pain_mirror',
                    custom_emojis TEXT NOT NULL DEFAULT '🎯 ⚡ 🛠️',
                    active_variant TEXT NOT NULL DEFAULT 'A',
                    hook_variant_a TEXT NOT NULL DEFAULT '',
                    hook_variant_b TEXT NOT NULL DEFAULT '',
                    full_sales_script TEXT NOT NULL,
                    call_to_action TEXT NOT NULL DEFAULT '',
                    objection_handlers_json TEXT NOT NULL DEFAULT '{}',
                    asset_positioning TEXT NOT NULL DEFAULT '',
                    channel_fit_note TEXT NOT NULL DEFAULT '',
                    recommended_tone TEXT NOT NULL DEFAULT '',
                    linked_customer_status TEXT NOT NULL DEFAULT '',
                    skills_used_json TEXT NOT NULL DEFAULT '[]',
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );
                CREATE INDEX IF NOT EXISTS idx_sales_experiments_user ON sales_experiments(user_id, updated_at DESC);

                CREATE TABLE IF NOT EXISTS authority_profiles (
                    authority_id TEXT PRIMARY KEY,
                    user_id TEXT NOT NULL,
                    authority_title TEXT NOT NULL,
                    authority_statement TEXT NOT NULL,
                    founder_name TEXT NOT NULL DEFAULT 'Founder',
                    category TEXT NOT NULL DEFAULT 'WORKFLOW_AUTOMATION',
                    category_label TEXT NOT NULL DEFAULT 'Workflow automation',
                    bio TEXT NOT NULL DEFAULT '',
                    skills_text TEXT NOT NULL DEFAULT '',
                    available_hours REAL NOT NULL DEFAULT 15.0,
                    budget_usd REAL NOT NULL DEFAULT 500.0,
                    time_horizon_months INTEGER NOT NULL DEFAULT 6,
                    mcq_answers_json TEXT NOT NULL DEFAULT '{}',
                    intake_breakdown_json TEXT NOT NULL DEFAULT '{}',
                    capability_clusters_json TEXT NOT NULL DEFAULT '[]',
                    capability_intersections_json TEXT NOT NULL DEFAULT '[]',
                    contradictions_json TEXT NOT NULL DEFAULT '[]',
                    fig2_handoff_stages_json TEXT NOT NULL DEFAULT '[]',
                    confidence_score REAL NOT NULL DEFAULT 0.85,
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );
                CREATE INDEX IF NOT EXISTS idx_authority_profiles_user ON authority_profiles(user_id, updated_at DESC);
                """
            )
            with self.connect() as db:
                existing_cols = {
                    row["name"]
                    for row in db.execute("PRAGMA table_info(customer_profiles)").fetchall()
                }
                for col_name, col_def in (
                    ("interest_stage", "TEXT NOT NULL DEFAULT 'Considering'"),
                    ("before_obstacle", "TEXT NOT NULL DEFAULT ''"),
                    ("during_obstacle", "TEXT NOT NULL DEFAULT ''"),
                    ("after_obstacle", "TEXT NOT NULL DEFAULT ''"),
                    ("capability_relief", "TEXT NOT NULL DEFAULT ''"),
                ):
                    if col_name not in existing_cols:
                        db.execute(f"ALTER TABLE customer_profiles ADD COLUMN {col_name} {col_def}")

    @contextmanager
    def connect(self):
        with closing(sqlite3.connect(self.path)) as db, db:
            db.row_factory = sqlite3.Row
            db.execute("PRAGMA foreign_keys = ON")
            yield db

    def upsert_session(
        self,
        session_id: str,
        user_id: str,
        title: str,
        category: str,
        skills_context: str = "",
    ) -> None:
        now = datetime.now(timezone.utc).isoformat()
        with self.connect() as db:
            existing = db.execute(
                "SELECT session_id, skills_context FROM harness_sessions WHERE session_id = ?",
                (session_id,),
            ).fetchone()
            if existing:
                new_skills = skills_context or existing["skills_context"]
                db.execute(
                    """UPDATE harness_sessions
                       SET title = ?, category = ?, skills_context = ?, updated_at = ?
                       WHERE session_id = ? AND user_id = ?""",
                    (title, category, new_skills, now, session_id, user_id),
                )
            else:
                db.execute(
                    """INSERT INTO harness_sessions
                       (session_id, user_id, title, category, skills_context, created_at, updated_at)
                       VALUES (?, ?, ?, ?, ?, ?, ?)""",
                    (session_id, user_id, title, category, skills_context, now, now),
                )

    def get_session(self, session_id: str, user_id: str) -> Optional[Dict[str, Any]]:
        with self.connect() as db:
            row = db.execute(
                "SELECT * FROM harness_sessions WHERE session_id = ? AND user_id = ?",
                (session_id, user_id),
            ).fetchone()
            return dict(row) if row else None

    def upsert_turn(
        self,
        turn_id: str,
        session_id: str,
        user_id: str,
        user_message: str,
        selected_harness: str,
        status: str,
        routing: Dict[str, Any],
        selected_tools: List[str],
        hitl_decision: Optional[str] = None,
        pipeline_result: Optional[Dict[str, Any]] = None,
        agent_result: Optional[Dict[str, Any]] = None,
        assistant_reply: str = "",
        llm_model: str = "",
    ) -> None:
        now = datetime.now(timezone.utc).isoformat()
        with self.connect() as db:
            existing = db.execute(
                "SELECT assistant_reply, llm_model FROM harness_turns WHERE turn_id = ? AND user_id = ?",
                (turn_id, user_id),
            ).fetchone()
            if existing:
                db.execute(
                    """UPDATE harness_turns
                       SET selected_harness = ?, status = ?, routing_json = ?, selected_tools_json = ?,
                           hitl_decision = ?, pipeline_json = ?, agent_json = ?,
                           assistant_reply = CASE WHEN ? != '' THEN ? ELSE assistant_reply END,
                           llm_model = CASE WHEN ? != '' THEN ? ELSE llm_model END,
                           updated_at = ?
                       WHERE turn_id = ? AND user_id = ?""",
                    (
                        selected_harness,
                        status,
                        json.dumps(routing),
                        json.dumps(selected_tools),
                        hitl_decision,
                        json.dumps(pipeline_result) if pipeline_result is not None else None,
                        json.dumps(agent_result) if agent_result is not None else None,
                        assistant_reply,
                        assistant_reply,
                        llm_model,
                        llm_model,
                        now,
                        turn_id,
                        user_id,
                    ),
                )
            else:
                db.execute(
                    """INSERT INTO harness_turns
                       (turn_id, session_id, user_id, user_message, selected_harness, status,
                        routing_json, selected_tools_json, hitl_decision, pipeline_json,
                        agent_json, assistant_reply, llm_model, created_at, updated_at)
                       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                    (
                        turn_id,
                        session_id,
                        user_id,
                        user_message,
                        selected_harness,
                        status,
                        json.dumps(routing),
                        json.dumps(selected_tools),
                        hitl_decision,
                        json.dumps(pipeline_result) if pipeline_result is not None else None,
                        json.dumps(agent_result) if agent_result is not None else None,
                        assistant_reply,
                        llm_model,
                        now,
                        now,
                    ),
                )

    def update_turn_reply(self, session_id: str, turn_id: str, user_id: str, assistant_reply: str, llm_model: str) -> bool:
        now = datetime.now(timezone.utc).isoformat()
        with self.connect() as db:
            cur = db.execute(
                """UPDATE harness_turns
                   SET assistant_reply = ?, llm_model = ?, updated_at = ?
                   WHERE session_id = ? AND turn_id = ? AND user_id = ?""",
                (assistant_reply, llm_model, now, session_id, turn_id, user_id),
            )
            return cur.rowcount > 0

    def list_sessions_with_turns(self, user_id: str, limit: int = 20) -> List[Dict[str, Any]]:
        with self.connect() as db:
            sess_rows = db.execute(
                """SELECT * FROM harness_sessions
                   WHERE user_id = ?
                   ORDER BY updated_at DESC
                   LIMIT ?""",
                (user_id, limit),
            ).fetchall()
            out: List[Dict[str, Any]] = []
            for s in sess_rows:
                turn_rows = db.execute(
                    """SELECT * FROM harness_turns
                       WHERE session_id = ? AND user_id = ?
                       ORDER BY created_at ASC""",
                    (s["session_id"], user_id),
                ).fetchall()
                turns = []
                for t in turn_rows:
                    turns.append(
                        {
                            "turn_id": t["turn_id"],
                            "user_message": t["user_message"],
                            "selected_harness": t["selected_harness"],
                            "status": t["status"],
                            "routing": json.loads(t["routing_json"]),
                            "selected_tools": json.loads(t["selected_tools_json"]),
                            "hitl_decision": t["hitl_decision"],
                            "pipeline_result": json.loads(t["pipeline_json"]) if t["pipeline_json"] else None,
                            "agent_result": json.loads(t["agent_json"]) if t["agent_json"] else None,
                            "assistant_reply": t["assistant_reply"],
                            "llm_model": t["llm_model"],
                            "created_at": t["created_at"],
                        }
                    )
                out.append(
                    {
                        "session_id": s["session_id"],
                        "title": s["title"],
                        "category": s["category"],
                        "skills_context": s["skills_context"],
                        "updated_at": s["updated_at"],
                        "turns": turns,
                    }
                )
            return out

    def delete_session(self, session_id: str, user_id: str) -> bool:
        with self.connect() as db:
            cur = db.execute(
                "DELETE FROM harness_sessions WHERE session_id = ? AND user_id = ?",
                (session_id, user_id),
            )
            return cur.rowcount > 0

    def upsert_customer_profile(self, customer_id: str, user_id: str, data: Dict[str, Any]) -> Dict[str, Any]:
        now = datetime.now(timezone.utc).isoformat()
        with self.connect() as db:
            existing = db.execute(
                "SELECT created_at FROM customer_profiles WHERE customer_id = ? AND user_id = ?",
                (customer_id, user_id),
            ).fetchone()
            created_at = existing["created_at"] if existing else now
            if existing:
                db.execute(
                    """UPDATE customer_profiles
                       SET customer_name = ?, company = ?, role = ?, contact = ?, category = ?,
                           pain_point = ?, symptoms = ?, root_cause = ?, solution_offer = ?,
                           status = ?, interest_stage = ?, before_obstacle = ?, during_obstacle = ?,
                           after_obstacle = ?, capability_relief = ?, notes = ?, source_turn_id = ?, updated_at = ?
                       WHERE customer_id = ? AND user_id = ?""",
                    (
                        data["customer_name"],
                        data.get("company", ""),
                        data.get("role", ""),
                        data.get("contact", ""),
                        data.get("category", "WORKFLOW_AUTOMATION"),
                        data["pain_point"],
                        data.get("symptoms", ""),
                        data.get("root_cause", ""),
                        data.get("solution_offer", ""),
                        data.get("status", "Discovery"),
                        data.get("interest_stage", "Considering"),
                        data.get("before_obstacle", ""),
                        data.get("during_obstacle", ""),
                        data.get("after_obstacle", ""),
                        data.get("capability_relief", ""),
                        data.get("notes", ""),
                        data.get("source_turn_id"),
                        now,
                        customer_id,
                        user_id,
                    ),
                )
            else:
                db.execute(
                    """INSERT INTO customer_profiles
                       (customer_id, user_id, customer_name, company, role, contact, category,
                        pain_point, symptoms, root_cause, solution_offer, status, interest_stage,
                        before_obstacle, during_obstacle, after_obstacle, capability_relief,
                        notes, source_turn_id, created_at, updated_at)
                       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                    (
                        customer_id,
                        user_id,
                        data["customer_name"],
                        data.get("company", ""),
                        data.get("role", ""),
                        data.get("contact", ""),
                        data.get("category", "WORKFLOW_AUTOMATION"),
                        data["pain_point"],
                        data.get("symptoms", ""),
                        data.get("root_cause", ""),
                        data.get("solution_offer", ""),
                        data.get("status", "Discovery"),
                        data.get("interest_stage", "Considering"),
                        data.get("before_obstacle", ""),
                        data.get("during_obstacle", ""),
                        data.get("after_obstacle", ""),
                        data.get("capability_relief", ""),
                        data.get("notes", ""),
                        data.get("source_turn_id"),
                        created_at,
                        now,
                    ),
                )
            row = db.execute(
                "SELECT * FROM customer_profiles WHERE customer_id = ? AND user_id = ?",
                (customer_id, user_id),
            ).fetchone()
            return dict(row)

    def list_customer_profiles(self, user_id: str) -> List[Dict[str, Any]]:
        with self.connect() as db:
            rows = db.execute(
                "SELECT * FROM customer_profiles WHERE user_id = ? ORDER BY updated_at DESC",
                (user_id,),
            ).fetchall()
            return [dict(r) for r in rows]

    def delete_customer_profile(self, customer_id: str, user_id: str) -> bool:
        with self.connect() as db:
            cur = db.execute(
                "DELETE FROM customer_profiles WHERE customer_id = ? AND user_id = ?",
                (customer_id, user_id),
            )
            return cur.rowcount > 0

    DEFAULT_CHANNELS = (
        "whatsapp",
        "instagram",
        "telegram",
        "gmail",
        "substack",
        "reddit",
        "linkedin",
    )

    def list_integrations(self, user_id: str) -> List[Dict[str, Any]]:
        now = datetime.now(timezone.utc).isoformat()
        with self.connect() as db:
            rows = db.execute(
                "SELECT * FROM channel_integrations WHERE user_id = ?",
                (user_id,),
            ).fetchall()
            by_channel = {r["channel"]: dict(r) for r in rows}
            out: List[Dict[str, Any]] = []
            for ch in self.DEFAULT_CHANNELS:
                if ch in by_channel:
                    item = by_channel[ch]
                    item["enabled"] = bool(item["enabled"])
                    out.append(item)
                else:
                    out.append(
                        {
                            "channel": ch,
                            "user_id": user_id,
                            "enabled": False,
                            "handle": "",
                            "automation_mode": "future_auto",
                            "updated_at": now,
                        }
                    )
            return out

    def upsert_integration(
        self,
        user_id: str,
        channel: str,
        enabled: bool,
        handle: str = "",
        automation_mode: str = "future_auto",
    ) -> Dict[str, Any]:
        now = datetime.now(timezone.utc).isoformat()
        with self.connect() as db:
            db.execute(
                """INSERT INTO channel_integrations (user_id, channel, enabled, handle, automation_mode, updated_at)
                   VALUES (?, ?, ?, ?, ?, ?)
                   ON CONFLICT(user_id, channel) DO UPDATE SET
                     enabled = excluded.enabled,
                     handle = excluded.handle,
                     automation_mode = excluded.automation_mode,
                     updated_at = excluded.updated_at""",
                (user_id, channel, 1 if enabled else 0, handle, automation_mode, now),
            )
            row = db.execute(
                "SELECT * FROM channel_integrations WHERE user_id = ? AND channel = ?",
                (user_id, channel),
            ).fetchone()
            out = dict(row)
            out["enabled"] = bool(out["enabled"])
            return out

    def _hydrate_experiment(self, row: sqlite3.Row) -> Dict[str, Any]:
        return {
            "experiment_id": row["experiment_id"],
            "user_id": row["user_id"],
            "customer_id": row["customer_id"],
            "experiment_title": row["experiment_title"],
            "customer_name": row["customer_name"],
            "company": row["company"],
            "category": row["category"],
            "target_channel": row["target_channel"],
            "emoji_preset": row["emoji_preset"],
            "custom_emojis": row["custom_emojis"],
            "active_variant": row["active_variant"],
            "hook_variant_a": row["hook_variant_a"],
            "hook_variant_b": row["hook_variant_b"],
            "full_sales_script": row["full_sales_script"],
            "call_to_action": row["call_to_action"],
            "objection_handlers": json.loads(row["objection_handlers_json"] or "{}"),
            "asset_positioning": row["asset_positioning"],
            "channel_fit_note": row["channel_fit_note"],
            "recommended_tone": row["recommended_tone"],
            "linked_customer_status": row["linked_customer_status"],
            "skills_used": json.loads(row["skills_used_json"] or "[]"),
            "created_at": row["created_at"],
            "updated_at": row["updated_at"],
        }

    def upsert_sales_experiment(
        self,
        experiment_id: str,
        user_id: str,
        data: Dict[str, Any],
    ) -> Dict[str, Any]:
        now = datetime.now(timezone.utc).isoformat()
        with self.connect() as db:
            existing = db.execute(
                "SELECT created_at FROM sales_experiments WHERE experiment_id = ? AND user_id = ?",
                (experiment_id, user_id),
            ).fetchone()
            created_at = existing["created_at"] if existing else now
            obj_json = json.dumps(data.get("objection_handlers", {}))
            skills_json = json.dumps(data.get("skills_used", []))
            if existing:
                db.execute(
                    """UPDATE sales_experiments
                       SET customer_id = ?, experiment_title = ?, customer_name = ?, company = ?,
                           category = ?, target_channel = ?, emoji_preset = ?, custom_emojis = ?,
                           active_variant = ?, hook_variant_a = ?, hook_variant_b = ?,
                           full_sales_script = ?, call_to_action = ?, objection_handlers_json = ?,
                           asset_positioning = ?, channel_fit_note = ?, recommended_tone = ?,
                           linked_customer_status = ?, skills_used_json = ?, updated_at = ?
                       WHERE experiment_id = ? AND user_id = ?""",
                    (
                        data.get("customer_id"),
                        data["experiment_title"],
                        data.get("customer_name", ""),
                        data.get("company", ""),
                        data.get("category", "WORKFLOW_AUTOMATION"),
                        data.get("target_channel", "whatsapp"),
                        data.get("emoji_preset", "pain_mirror"),
                        data.get("custom_emojis", "🎯 ⚡ 🛠️"),
                        data.get("active_variant", "A"),
                        data.get("hook_variant_a", ""),
                        data.get("hook_variant_b", ""),
                        data["full_sales_script"],
                        data.get("call_to_action", ""),
                        obj_json,
                        data.get("asset_positioning", ""),
                        data.get("channel_fit_note", ""),
                        data.get("recommended_tone", ""),
                        data.get("linked_customer_status", ""),
                        skills_json,
                        now,
                        experiment_id,
                        user_id,
                    ),
                )
            else:
                db.execute(
                    """INSERT INTO sales_experiments
                       (experiment_id, user_id, customer_id, experiment_title, customer_name, company,
                        category, target_channel, emoji_preset, custom_emojis, active_variant,
                        hook_variant_a, hook_variant_b, full_sales_script, call_to_action,
                        objection_handlers_json, asset_positioning, channel_fit_note,
                        recommended_tone, linked_customer_status, skills_used_json, created_at, updated_at)
                       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                    (
                        experiment_id,
                        user_id,
                        data.get("customer_id"),
                        data["experiment_title"],
                        data.get("customer_name", ""),
                        data.get("company", ""),
                        data.get("category", "WORKFLOW_AUTOMATION"),
                        data.get("target_channel", "whatsapp"),
                        data.get("emoji_preset", "pain_mirror"),
                        data.get("custom_emojis", "🎯 ⚡ 🛠️"),
                        data.get("active_variant", "A"),
                        data.get("hook_variant_a", ""),
                        data.get("hook_variant_b", ""),
                        data["full_sales_script"],
                        data.get("call_to_action", ""),
                        obj_json,
                        data.get("asset_positioning", ""),
                        data.get("channel_fit_note", ""),
                        data.get("recommended_tone", ""),
                        data.get("linked_customer_status", ""),
                        skills_json,
                        created_at,
                        now,
                    ),
                )
            row = db.execute(
                "SELECT * FROM sales_experiments WHERE experiment_id = ? AND user_id = ?",
                (experiment_id, user_id),
            ).fetchone()
            return self._hydrate_experiment(row)

    def list_sales_experiments(self, user_id: str) -> List[Dict[str, Any]]:
        with self.connect() as db:
            rows = db.execute(
                "SELECT * FROM sales_experiments WHERE user_id = ? ORDER BY updated_at DESC",
                (user_id,),
            ).fetchall()
            return [self._hydrate_experiment(r) for r in rows]

    def delete_sales_experiment(self, experiment_id: str, user_id: str) -> bool:
        with self.connect() as db:
            cur = db.execute(
                "DELETE FROM sales_experiments WHERE experiment_id = ? AND user_id = ?",
                (experiment_id, user_id),
            )
            return cur.rowcount > 0

    def _hydrate_authority(self, row: sqlite3.Row) -> Dict[str, Any]:
        raw_mcq = json.loads(row["mcq_answers_json"] or "{}")
        custom_answers = raw_mcq.pop("__custom", {}) if isinstance(raw_mcq, dict) else {}
        return {
            "authority_id": row["authority_id"],
            "user_id": row["user_id"],
            "authority_title": row["authority_title"],
            "authority_statement": row["authority_statement"],
            "founder_name": row["founder_name"],
            "category": row["category"],
            "category_label": row["category_label"],
            "bio": row["bio"],
            "skills_text": row["skills_text"],
            "available_hours": float(row["available_hours"]),
            "budget_usd": float(row["budget_usd"]),
            "time_horizon_months": int(row["time_horizon_months"]),
            "mcq_answers": raw_mcq,
            "custom_answers": custom_answers,
            "intake_breakdown": json.loads(row["intake_breakdown_json"] or "{}"),
            "capability_clusters": json.loads(row["capability_clusters_json"] or "[]"),
            "capability_intersections": json.loads(row["capability_intersections_json"] or "[]"),
            "contradictions": json.loads(row["contradictions_json"] or "[]"),
            "fig2_handoff_stages": json.loads(row["fig2_handoff_stages_json"] or "[]"),
            "confidence_score": float(row["confidence_score"]),
            "created_at": row["created_at"],
            "updated_at": row["updated_at"],
        }

    def upsert_authority_profile(
        self,
        authority_id: str,
        user_id: str,
        data: Dict[str, Any],
    ) -> Dict[str, Any]:
        now = datetime.now(timezone.utc).isoformat()
        with self.connect() as db:
            existing = db.execute(
                "SELECT created_at FROM authority_profiles WHERE authority_id = ? AND user_id = ?",
                (authority_id, user_id),
            ).fetchone()
            created_at = existing["created_at"] if existing else now
            packed_mcq = dict(data.get("mcq_answers", {}))
            if data.get("custom_answers"):
                packed_mcq["__custom"] = data["custom_answers"]
            mcq_json = json.dumps(packed_mcq)
            intake_json = json.dumps(data.get("intake_breakdown", {}))
            clusters_json = json.dumps(data.get("capability_clusters", []))
            inter_json = json.dumps(data.get("capability_intersections", []))
            contra_json = json.dumps(data.get("contradictions", []))
            fig2_json = json.dumps(data.get("fig2_handoff_stages", []))
            if existing:
                db.execute(
                    """UPDATE authority_profiles
                       SET authority_title = ?, authority_statement = ?, founder_name = ?, category = ?,
                           category_label = ?, bio = ?, skills_text = ?, available_hours = ?,
                           budget_usd = ?, time_horizon_months = ?, mcq_answers_json = ?,
                           intake_breakdown_json = ?, capability_clusters_json = ?,
                           capability_intersections_json = ?, contradictions_json = ?,
                           fig2_handoff_stages_json = ?, confidence_score = ?, updated_at = ?
                       WHERE authority_id = ? AND user_id = ?""",
                    (
                        data["authority_title"],
                        data["authority_statement"],
                        data.get("founder_name", "Founder"),
                        data.get("category", "WORKFLOW_AUTOMATION"),
                        data.get("category_label", "Workflow automation"),
                        data.get("bio", ""),
                        data.get("skills_text", ""),
                        float(data.get("available_hours", 15.0)),
                        float(data.get("budget_usd", 500.0)),
                        int(data.get("time_horizon_months", 6)),
                        mcq_json,
                        intake_json,
                        clusters_json,
                        inter_json,
                        contra_json,
                        fig2_json,
                        float(data.get("confidence_score", 0.85)),
                        now,
                        authority_id,
                        user_id,
                    ),
                )
            else:
                db.execute(
                    """INSERT INTO authority_profiles
                       (authority_id, user_id, authority_title, authority_statement, founder_name, category,
                        category_label, bio, skills_text, available_hours, budget_usd, time_horizon_months,
                        mcq_answers_json, intake_breakdown_json, capability_clusters_json,
                        capability_intersections_json, contradictions_json, fig2_handoff_stages_json,
                        confidence_score, created_at, updated_at)
                       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                    (
                        authority_id,
                        user_id,
                        data["authority_title"],
                        data["authority_statement"],
                        data.get("founder_name", "Founder"),
                        data.get("category", "WORKFLOW_AUTOMATION"),
                        data.get("category_label", "Workflow automation"),
                        data.get("bio", ""),
                        data.get("skills_text", ""),
                        float(data.get("available_hours", 15.0)),
                        float(data.get("budget_usd", 500.0)),
                        int(data.get("time_horizon_months", 6)),
                        mcq_json,
                        intake_json,
                        clusters_json,
                        inter_json,
                        contra_json,
                        fig2_json,
                        float(data.get("confidence_score", 0.85)),
                        created_at,
                        now,
                    ),
                )
            row = db.execute(
                "SELECT * FROM authority_profiles WHERE authority_id = ? AND user_id = ?",
                (authority_id, user_id),
            ).fetchone()
            return self._hydrate_authority(row)

    def list_authority_profiles(self, user_id: str) -> List[Dict[str, Any]]:
        with self.connect() as db:
            rows = db.execute(
                "SELECT * FROM authority_profiles WHERE user_id = ? ORDER BY updated_at DESC",
                (user_id,),
            ).fetchall()
            return [self._hydrate_authority(r) for r in rows]
