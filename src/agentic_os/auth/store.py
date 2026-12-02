import hashlib
import json
import os
import secrets
import sqlite3
import time
from contextlib import closing, contextmanager
from functools import lru_cache
from pathlib import Path

from pydantic import BaseModel, Field


DEMO_FOUNDER_ID = "usr-founder-01"
DEMO_ADMIN_ID = "usr-admin-01"


def demo_auth_enabled() -> bool:
    return os.environ.get("AGENTIC_OS_DEMO_AUTH") == "1"


class UserRecord(BaseModel):
    user_id: str
    email: str
    full_name: str
    role: str = "founder"
    scopes: list[str] = Field(default_factory=lambda: ["pipeline:run", "agent:run", "memo:approve"])
    hashed_password: str | None = None
    auth_provider: str = "local"
    is_active: bool = True

    @property
    def can_sign_in(self) -> bool:
        return self.is_active and (
            self.user_id not in {DEMO_FOUNDER_ID, DEMO_ADMIN_ID} or demo_auth_enabled()
        )


class OAuthAttempt(BaseModel):
    provider: str
    verifier: str
    nonce: str
    return_to: str
    browser: bool
    sandbox: bool


class AccountConflict(Exception):
    pass


def _digest(value: str) -> str:
    return hashlib.sha256(value.encode()).hexdigest()


def _read_user(row: sqlite3.Row | None) -> UserRecord | None:
    if row is None:
        return None
    fields = dict(row)
    fields["scopes"] = json.loads(fields["scopes"])
    return UserRecord.model_validate(fields)


def _insert_user(db: sqlite3.Connection, user: UserRecord) -> None:
    fields = user.model_dump()
    fields["scopes"] = json.dumps(user.scopes)
    db.execute(
        """INSERT INTO users
           (user_id, email, full_name, role, scopes, hashed_password, auth_provider, is_active)
           VALUES (:user_id, :email, :full_name, :role, :scopes, :hashed_password, :auth_provider, :is_active)""",
        fields,
    )


class AuthStore:
    def __init__(self, path: Path):
        self.path = path
        path.parent.mkdir(parents=True, exist_ok=True)
        with self.connect() as db:
            db.executescript("""
                CREATE TABLE IF NOT EXISTS users (
                    user_id TEXT PRIMARY KEY,
                    email TEXT NOT NULL UNIQUE,
                    full_name TEXT NOT NULL,
                    role TEXT NOT NULL,
                    scopes TEXT NOT NULL,
                    hashed_password TEXT,
                    auth_provider TEXT NOT NULL,
                    is_active INTEGER NOT NULL
                );
                CREATE TABLE IF NOT EXISTS oauth_accounts (
                    provider TEXT NOT NULL,
                    subject TEXT NOT NULL,
                    user_id TEXT NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
                    PRIMARY KEY (provider, subject)
                );
                CREATE TABLE IF NOT EXISTS sessions (
                    token_hash TEXT PRIMARY KEY,
                    user_id TEXT NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
                    expires_at INTEGER NOT NULL
                );
                CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires_at);
                CREATE TABLE IF NOT EXISTS oauth_attempts (
                    state_hash TEXT PRIMARY KEY,
                    data TEXT NOT NULL,
                    expires_at INTEGER NOT NULL
                );
                CREATE INDEX IF NOT EXISTS oauth_attempts_expiry ON oauth_attempts(expires_at);
                CREATE TABLE IF NOT EXISTS auth_limits (
                    bucket TEXT PRIMARY KEY,
                    attempts INTEGER NOT NULL,
                    expires_at INTEGER NOT NULL
                );
                CREATE INDEX IF NOT EXISTS auth_limits_expiry ON auth_limits(expires_at);
            """)

    @contextmanager
    def connect(self):
        with closing(sqlite3.connect(self.path)) as db, db:
            db.row_factory = sqlite3.Row
            db.execute("PRAGMA foreign_keys = ON")
            yield db

    def create_user(self, user: UserRecord) -> None:
        with self.connect() as db:
            try:
                _insert_user(db, user)
            except sqlite3.IntegrityError as exc:
                if db.execute("SELECT 1 FROM users WHERE email = ?", (user.email,)).fetchone():
                    raise AccountConflict from exc
                raise

    def by_email(self, email: str) -> UserRecord | None:
        with self.connect() as db:
            return _read_user(db.execute("SELECT * FROM users WHERE email = ?", (email,)).fetchone())

    def by_id(self, user_id: str) -> UserRecord | None:
        with self.connect() as db:
            return _read_user(db.execute("SELECT * FROM users WHERE user_id = ?", (user_id,)).fetchone())

    def users(self) -> list[UserRecord]:
        with self.connect() as db:
            return [_read_user(row) for row in db.execute("SELECT * FROM users ORDER BY email")]

    def oauth_user(self, provider: str, subject: str, candidate: UserRecord) -> UserRecord:
        with self.connect() as db:
            db.execute("BEGIN IMMEDIATE")
            existing = _read_user(db.execute(
                """SELECT users.* FROM oauth_accounts JOIN users USING (user_id)
                   WHERE provider = ? AND subject = ?""",
                (provider, subject),
            ).fetchone())
            if existing is not None:
                return existing
            if db.execute("SELECT 1 FROM users WHERE email = ?", (candidate.email,)).fetchone():
                raise AccountConflict
            _insert_user(db, candidate)
            db.execute(
                "INSERT INTO oauth_accounts (provider, subject, user_id) VALUES (?, ?, ?)",
                (provider, subject, candidate.user_id),
            )
            return candidate

    def create_session(self, user_id: str, previous_token: str | None, lifetime: int) -> str:
        token = secrets.token_urlsafe(32)
        now = int(time.time())
        with self.connect() as db:
            db.execute("DELETE FROM sessions WHERE expires_at <= ?", (now,))
            if previous_token:
                db.execute("DELETE FROM sessions WHERE token_hash = ?", (_digest(previous_token),))
            db.execute(
                "INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)",
                (_digest(token), user_id, now + lifetime),
            )
        return token

    def session_user(self, token: str) -> UserRecord | None:
        with self.connect() as db:
            return _read_user(db.execute(
                """SELECT users.* FROM sessions JOIN users USING (user_id)
                   WHERE token_hash = ? AND expires_at > ?""",
                (_digest(token), int(time.time())),
            ).fetchone())

    def revoke_session(self, token: str) -> None:
        with self.connect() as db:
            db.execute("DELETE FROM sessions WHERE token_hash = ?", (_digest(token),))

    def consume_auth_limit(self, limits: dict[str, int], lifetime: int) -> int:
        now = int(time.time())
        with self.connect() as db:
            db.execute("DELETE FROM auth_limits WHERE expires_at <= ?", (now,))
            for key, limit in limits.items():
                row = db.execute(
                    "SELECT attempts, expires_at FROM auth_limits WHERE bucket = ?", (_digest(key),),
                ).fetchone()
                if row is not None and row["attempts"] >= limit:
                    return row["expires_at"] - now
            for key in limits:
                db.execute(
                    """INSERT INTO auth_limits (bucket, attempts, expires_at) VALUES (?, 1, ?)
                       ON CONFLICT (bucket) DO UPDATE SET attempts = attempts + 1""",
                    (_digest(key), now + lifetime),
                )
        return 0

    def save_attempt(self, state: str, attempt: OAuthAttempt, lifetime: int) -> None:
        now = int(time.time())
        with self.connect() as db:
            db.execute("DELETE FROM oauth_attempts WHERE expires_at <= ?", (now,))
            db.execute(
                "INSERT INTO oauth_attempts (state_hash, data, expires_at) VALUES (?, ?, ?)",
                (_digest(state), attempt.model_dump_json(), now + lifetime),
            )

    def read_attempt(self, state: str, *, consume: bool = False) -> OAuthAttempt | None:
        with self.connect() as db:
            if consume:
                db.execute("BEGIN IMMEDIATE")
            row = db.execute(
                "SELECT data FROM oauth_attempts WHERE state_hash = ? AND expires_at > ?",
                (_digest(state), int(time.time())),
            ).fetchone()
            if row is None:
                return None
            if consume:
                db.execute("DELETE FROM oauth_attempts WHERE state_hash = ?", (_digest(state),))
            return OAuthAttempt.model_validate_json(row["data"])


@lru_cache(maxsize=8)
def _store(path: Path, demo_accounts: bool) -> AuthStore:
    store = AuthStore(path)
    if demo_accounts:
        from src.agentic_os.auth.security import hash_password

        founder = UserRecord(
            user_id=DEMO_FOUNDER_ID, email="ahmed@nu.edu.pk", full_name="Ahmed Raza",
            hashed_password=hash_password("founder123"),
        )
        admin = UserRecord(
            user_id=DEMO_ADMIN_ID, email="admin@nu.edu.pk", full_name="FYP Evaluator Admin",
            role="admin", scopes=[*founder.scopes, "admin:read"],
            hashed_password=hash_password("admin123"),
        )
        for user in (founder, admin):
            try:
                store.create_user(user)
            except AccountConflict:
                pass
    return store


def auth_store() -> AuthStore:
    path = Path(os.environ.get("AGENTIC_OS_AUTH_DB", ".data/auth.sqlite3")).resolve()
    return _store(path, demo_auth_enabled())
