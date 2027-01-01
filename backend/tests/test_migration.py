from pathlib import Path
import json
from fastapi.testclient import TestClient
from backend.main import app
from backend.services.evaluation import ROOT


def test_bundle():
    import re
    c=TestClient(app)
    page=c.get("/").text
    assets=re.findall(r'(?:href|src)="(/assets/[^"]+)"',page)
    assert assets and all(c.get(url).status_code==200 for url in assets)


def test_saved_v1(tmp_path):
    import sqlite3
    previous=app.state.database
    try:
        app.state.database=tmp_path/"test.sqlite3"
        c=TestClient(app)
        assert not c.get("/api/history").json()
        record={"config":{"id":"demo","budget":6000,"method":"solver"},"results":{},"revision":1,"name":"Payroll demo"}
        with sqlite3.connect(app.state.database) as db:
            db.execute("INSERT INTO runs(created,record) VALUES (?,?)",("2026-12-23",json.dumps(record)))
        assert c.get("/api/history").json()[0]["config"]==record["config"]
        assert c.post("/api/history",json=record["config"]).json()["id"]==2
        assert c.get("/api/history").json()[0]["results"]["solver"]["plan"]==["B","C"]
    finally:
        app.state.database=previous


def test_contract():
    c=TestClient(app)
    for name in ("aster","demo","nova"):
        assert c.get("/api/data/"+name+".json").json()==json.loads((ROOT/"datasets"/(name+".json")).read_text(encoding="utf8"))
    assert c.post("/api/evaluate",content="test").status_code==415
    assert c.post("/api/evaluate",json={"id":"demo","budget":3000,"required":["V01"]}).json()["solver"]["status"]=="Infeasible"
    assert c.post("/api/evaluate",json={"id":"aster","budget":25000,"protect":True}).json()["solver"]["score"]==31
