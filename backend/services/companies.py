"""Validated, local company snapshots. The bundled examples are immutable."""
import json
import re
from typing import Annotated
from uuid import uuid4
from pydantic import BaseModel, ConfigDict, Field, StringConstraints, ValidationError
from fastapi import HTTPException

from ..database.history import database
from ..core.optimizer import Twin
from .evaluation import CATALOG

Label = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100,
                                         pattern=r"^[^\x00-\x1f\x7f]+$")]
Code = Annotated[str, StringConstraints(strip_whitespace=True, pattern=r"^[A-Za-z0-9][A-Za-z0-9_-]{0,31}$")]
Money = Annotated[int, Field(ge=0, le=10_000_000)]


class Record(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)


class Role(Record):
    name: Label
    dept: Label
    icon: str = Field(default="users", max_length=40)


class Permission(Record):
    id: Code
    role: Label
    service: Label
    action: Label
    weight: int = Field(ge=0, le=100)
    current: bool = True
    approved: bool


class Workflow(Record):
    name: Label
    needs: list[Code] = Field(min_length=1, max_length=500)
    mandatory: bool


class Control(Record):
    id: Code
    name: Label
    cost: int = Field(ge=1, le=10_000_000)
    removes: list[Code] = Field(min_length=1, max_length=500)


class Company(Record):
    name: Label
    budget: Money
    roles: list[Role] = Field(min_length=1, max_length=150)
    permissions: list[Permission] = Field(min_length=1, max_length=500)
    controls: list[Control] = Field(default_factory=list, max_length=100)
    tasks: list[Workflow] = Field(default_factory=list, max_length=150)
    services: list[Label] = Field(default_factory=list, max_length=500)
    seed: int = Field(default=0, ge=0, le=2147483647)


def validate(data):
    if not isinstance(data, dict):
        raise ValueError("Expected one company object.")
    try:
        item = Company.model_validate({k:v for k,v in data.items() if k not in ("id","revision")})
    except ValidationError as exc:
        errors = []
        for e in exc.errors(include_url=False, include_input=False)[:4]:
            path = " ".join(str(i+1) if isinstance(i,int) else i for i in e["loc"])
            errors.append(f"{path} — {e['msg']}")
        raise ValueError(". ".join(errors)) from None
    for group, records, field in [("role",item.roles,"name"),("permission",item.permissions,"id"),
                                   ("workflow",item.tasks,"name"),("control",item.controls,"id")]:
        seen = set()
        for record in records:
            key = getattr(record,field)
            if key.casefold() in seen:
                raise ValueError(f"Duplicate {group} identifier {key}.")
            seen.add(key.casefold())
    roles = {r.name for r in item.roles}
    known = {p.id:p for p in item.permissions}
    seen = set()
    for p in item.permissions:
        if p.role not in roles:
            raise ValueError(f"{p.id} refers to an unknown role, {p.role}.")
        if p.id in ("constructor","prototype","toString","valueOf","hasOwnProperty","toLocaleString",
                    "isPrototypeOf","propertyIsEnumerable"):
            raise ValueError(f"Select another permission ID instead of {p.id}.")
        triple = (p.role,p.service,p.action)
        if triple in seen:
            raise ValueError(f"{p.id} duplicates an existing role, service and action.")
        seen.add(triple)
        if p.current and not p.approved:
            if not p.weight:
                raise ValueError(f"{p.id} needs 1 to 100 priority points for unapproved access.")
        else:
            p.weight = 0
    for task in item.tasks:
        for key in task.needs:
            if key not in known or not (known[key].current and known[key].approved):
                raise ValueError(f"{task.name} requires {key}. Workflows need current, approved permissions.")
        task.needs = list(dict.fromkeys(task.needs))
    for c in item.controls:
        for key in c.removes:
            if key not in known or not known[key].current:
                raise ValueError(f"Control {c.id} must reference a current permission. Check {key}.")
        c.removes = list(dict.fromkeys(c.removes))
    item.services = list(dict.fromkeys(item.services + [p.service for p in item.permissions]))
    if len(item.services)>500:
        raise ValueError("A company may have up to 500 services.")
    result = item.model_dump()
    Twin(result)
    return result


def table(db):
    db.execute("""CREATE TABLE IF NOT EXISTS companies (
        id TEXT PRIMARY KEY, name_key TEXT UNIQUE NOT NULL, revision INTEGER NOT NULL,
        archived INTEGER NOT NULL DEFAULT 0, snapshot TEXT NOT NULL)""")


def snapshots(path, archived=False):
    with database(path) as db:
        table(db)
        return [json.loads(row[0]) for row in db.execute(
            "SELECT snapshot FROM companies WHERE archived=? ORDER BY name_key", (int(archived),))]


def get(path, key, revision=None):
    if key in CATALOG:
        data = CATALOG[key]
    else:
        with database(path) as db:
            table(db)
            row = db.execute("SELECT snapshot FROM companies WHERE id=? AND archived=0",(key,)).fetchone()
            if row is None:
                raise ValueError("Company is unavailable. Restore it in Companies or refresh the page.")
            data = json.loads(row[0])
    if revision is not None and data["revision"] != revision:
        raise HTTPException(409,"This company changed in another tab. Refresh to load the latest version.")
    return data


def save(path, data):
    snapshot = validate(data)
    key = data.get("id") or ""
    revision = data.get("revision",0)
    if not isinstance(key,str) or (key and not re.fullmatch(r"co_[a-f0-9]{32}",key)):
        raise ValueError("Built-in examples are read-only. Save a new copy.")
    if type(revision) is not int or revision<0 or revision>2_000_000_000:
        raise ValueError("Invalid company revision.")
    name = snapshot["name"].casefold()
    with database(path) as db:
        table(db)
        db.execute("BEGIN IMMEDIATE")
        if name in {d["name"].casefold() for d in CATALOG.values()} or db.execute(
                "SELECT 1 FROM companies WHERE name_key=? AND id<>?",(name,key)).fetchone():
            raise ValueError("This company name is already in use. Choose another name or edit the existing company.")
        if key:
            row = db.execute("SELECT revision FROM companies WHERE id=? AND archived=0",(key,)).fetchone()
            if not row or row[0]!=revision:
                raise HTTPException(409,"This version has changed. Refresh before editing again.")
            snapshot.update(id=key,revision=revision+1)
            db.execute("UPDATE companies SET snapshot=?,name_key=?,revision=? WHERE id=?",
                       (json.dumps(snapshot),name,revision+1,key))
        else:
            snapshot.update(id="co_"+uuid4().hex,revision=1)
            db.execute("INSERT INTO companies(id,name_key,revision,snapshot) VALUES(?,?,1,?)",
                       (snapshot["id"],name,json.dumps(snapshot)))
    return snapshot


class Archive(Record):
    id: str = Field(pattern=r"^co_[a-f0-9]{32}$")
    archived: bool
    revision: int = Field(ge=1, le=2_000_000_000)


def archive(path, change):
    with database(path) as db:
        table(db)
        cursor = db.execute("UPDATE companies SET archived=? WHERE id=? AND revision=?",
                            (change.archived,change.id,change.revision))
        if not cursor.rowcount:
            raise HTTPException(409,"Refresh to see the current company version.")
    return {"archived":change.archived}
