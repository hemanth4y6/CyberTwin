"""Preserve the original SQLite schema and stored JSON records."""
import json
import sqlite3
from contextlib import contextmanager,closing
from datetime import datetime,timezone


@contextmanager
def database(path):
    with closing(sqlite3.connect(path,timeout=10)) as conn,conn:
        conn.execute("CREATE TABLE IF NOT EXISTS runs (id INTEGER PRIMARY KEY AUTOINCREMENT, created TEXT, record TEXT)")
        yield conn


def list_runs(path):
    with database(path) as conn:
        return [dict(id=i,created=t,**json.loads(record)) for i,t,record in
                conn.execute("SELECT id, created, record FROM runs ORDER BY id DESC")]


def insert(path,record):
    with database(path) as conn:
        row = conn.execute("INSERT INTO runs(created,record) VALUES(?,?)",
            (datetime.now(timezone.utc).isoformat(),json.dumps(record)))
        return {"id":row.lastrowid}
