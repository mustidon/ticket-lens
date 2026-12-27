"""Local-only shared desk. Keep ticket content separate from anonymous feedback."""
from pathlib import Path
import os
import json
import secrets
from contextlib import contextmanager
from typing import Literal
import psycopg
from psycopg.rows import dict_row
from fastapi import APIRouter, Header, HTTPException
from fastapi.responses import FileResponse
from pydantic import BaseModel, ConfigDict, Field

router = APIRouter()
ROOT = Path(__file__).parent


class Entry(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True, strict=True)
    text: str = Field(min_length=1, max_length=500)
    team: Literal["Netzwerk", "Software", "Hardware", "Zugang", "Review"]
    status: int = Field(ge=0, le=2)
    priority: int = Field(ge=0, le=2)
    version: int = Field(ge=0)


@contextmanager
def connection():
    uri = os.getenv("DATABASE_URL")
    if not uri:
        raise HTTPException(503, "Configure PostgreSQL first")
    with psycopg.connect(uri, row_factory=dict_row) as db:
        db.execute("""CREATE TABLE IF NOT EXISTS tickets(
            id serial PRIMARY KEY, text text NOT NULL, team text NOT NULL,
            priority int NOT NULL, status int NOT NULL, version int DEFAULT 1,
            created bigint DEFAULT (extract(epoch from now())*1000)::bigint
        )""")
        yield db


def identify(value):
    """Server-provisioned identities. Invalid configurations fail closed."""
    config = os.getenv("DESK_USERS")
    if os.getenv("REQUIRE_ACCOUNTS") == "1" and not config:
        raise HTTPException(503, "Configure accounts before serving")
    if not config:
        key = os.getenv("DESK_KEY")
        if key and secrets.compare_digest((value or "").encode(), ("Bearer " + key).encode()):
            return {"name": "Local", "role": "editor"}
        return {"name": "Guest", "role": "viewer"}
    try:
        accounts = json.loads(config)
        if not isinstance(accounts, dict):
            raise ValueError
        used = set()
        identity = None
        for name, account in accounts.items():
            key, role = account["key"], account["role"]
            if (not isinstance(key, str) or not key.isascii() or not key.isalnum()
                    or len(key) < 32 or key in used or role not in ("viewer", "editor")):
                raise ValueError
            used.add(key)
            if secrets.compare_digest((value or "").encode(), ("Bearer " + key).encode()):
                identity = {"name": name, "role": role}
    except (ValueError, KeyError, TypeError):
        raise HTTPException(503, "Invalid account configuration") from None
    if identity is None:
        raise HTTPException(401, "Account key required")
    return identity


def authorize(value):
    if identify(value)["role"] != "editor":
        raise HTTPException(403, "Editor key required")


@router.get("/session")
def session(authorization: str | None = Header(None)):
    return identify(authorization)


@router.get("/desk/")
def dashboard():
    return FileResponse(ROOT / "index.html")


@router.get("/desk/{asset}")
def assets(asset: Literal["desk.js", "desk.css"]):
    return FileResponse(ROOT / asset)


@router.get("/tickets")
def all_tickets(authorization: str | None = Header(None)):
    identify(authorization)
    with connection() as db:
        return db.execute("SELECT * FROM tickets ORDER BY id DESC").fetchall()


@router.post("/tickets", status_code=201)
def create(entry: Entry, authorization: str | None = Header(None)):
    authorize(authorization)
    with connection() as db:
        return db.execute("""INSERT INTO tickets (text,team,priority,status)
            VALUES (%(text)s,%(team)s,%(priority)s,%(status)s) RETURNING *""",
            entry.model_dump()).fetchone()


@router.put("/tickets/{ticket_id}")
def update(ticket_id: int, entry: Entry, authorization: str | None = Header(None)):
    authorize(authorization)
    with connection() as db:
        row = db.execute("""UPDATE tickets SET team=%(team)s, priority=%(priority)s,
            status=%(status)s, version=version+1
            WHERE id=%(id)s AND version=%(version)s AND text=%(text)s RETURNING *""",
            dict(entry.model_dump(), id=ticket_id)).fetchone()
        if not row:
            raise HTTPException(409, "Ticket changed or missing")
        return row
