"""Local company lifecycle tests. Every request uses temporary storage."""
from copy import deepcopy
from io import BytesIO
from openpyxl import Workbook
from fastapi.testclient import TestClient
import pytest

from backend.main import app
from backend.services.evaluation import CATALOG
from backend.services.imports import HEADERS, EXAMPLE


@pytest.fixture
def client(tmp_path):
    previous = app.state.database
    try:
        app.state.database = tmp_path / "local.sqlite3"
        with TestClient(app) as session:
            yield session
    finally:
        app.state.database = previous


def upload(client,fmt,raw):
    return client.post("/api/companies/preview/"+fmt,content=raw,
                       headers={"content-type":"application/octet-stream"})


def example(client,fmt="json"):
    response=client.get("/api/templates/company."+fmt)
    assert response.status_code==200
    result=upload(client,fmt,response.content)
    assert result.status_code==200,result.text
    return result.json()


@pytest.mark.parametrize("fmt",["json","csv","xlsx"])
def test_preview_equivalent(client,fmt):
    d=example(client,fmt)
    assert d==example(client)
    assert len(client.get("/api/scenarios").json())==3
    assert d["controls"][0]["removes"]==["P01","V01"]
    assert len(d["roles"])==4 and len(d["permissions"])==4
    assert d["tasks"][0]["mandatory"] is False
    assert "id" not in d


def test_company_lifecycle(client):
    initial=example(client)
    d=client.post("/api/companies",json=initial).json()
    assert d["id"].startswith("co_") and d["revision"]==1
    assert client.post("/api/companies",json=initial).status_code==400
    assert client.get("/api/data/"+d["id"]+".json").json()==d
    config=dict(id=d["id"],revision=d["revision"],budget=6000,plan=["C03"],method="manual")
    r=client.post("/api/evaluate",json=config).json()
    assert r["manual"]["optional"]==["Review invoices"] and r["manual"]["valid"]
    assert r["solver"]["score"]==0
    assert r["solver"]["score"]==r["exact"]["score"]
    assert client.post("/api/history",json=config).status_code==201
    points=client.post("/api/analytics",json=config).json()
    assert sorted(set(p["budget"] for p in points))==[p["budget"] for p in points]
    assert next(p for p in points if p["budget"]==6000)["solver"]["score"]==0
    d["tasks"][0]["mandatory"]=True
    d["name"]="Revised company"
    changed=client.post("/api/companies",json=d).json()
    assert changed["revision"]==2 and changed["id"]==d["id"]
    assert client.post("/api/companies",json=d).status_code==409
    assert client.post("/api/evaluate",json=config).status_code==409
    result=client.post("/api/evaluate",json=dict(config,revision=2)).json()
    assert not result["manual"]["valid"] and result["manual"]["blocked"]==["Review invoices"]
    assert "C03" not in result["solver"]["plan"]
    assert result["solver"]["score"]==6
    for flag in (True,False):
        assert client.post("/api/companies/archive",json=dict(id=d["id"],archived=flag,revision=2)).is_success
        assert len(client.get("/api/scenarios").json())==(3 if flag else 4)
        assert len(client.get("/api/companies/archived").json())==int(flag)
        assert client.get("/api/history").json()[0]["snapshot"]["name"]==initial["name"]
    assert client.get("/api/scenarios").json()[-1]["name"]=="Revised company"


@pytest.mark.parametrize("name",["demo","aster","nova"])
def test_copy_demo(client,name):
    import json
    src=deepcopy(CATALOG[name])
    d=upload(client,"json",json.dumps({"scenario":src}).encode()).json()
    assert "id" not in d
    assert client.post("/api/companies",json=src).status_code==400
    d["name"]+=" copy"
    res=client.post("/api/companies",json=d)
    assert res.status_code==200,res.text
    assert src==CATALOG[name]
    opts={"budget":src["budget"],"protect":True}
    score=lambda key:client.post("/api/evaluate",json=dict(opts,id=key)).json()["solver"]["score"]
    assert score(res.json()["id"])==score(name)


@pytest.mark.parametrize("mutate",[
    lambda d:d.update(budget=-1),lambda d:d.update(roles=[]),lambda d:d.update(name="   "),
    lambda d:d["permissions"][0].update(role="missing"),
    lambda d:d["controls"][0].update(removes=["bad"]),
    lambda d:d["permissions"][0].update(id="V01"),
    lambda d:d["tasks"][0].update(needs=["V01"]),
    lambda d:d["tasks"][0].update(mandatory="false"),
    lambda d:d["permissions"][0].update(current=False),
    lambda d:d["permissions"][2].update(weight=101),
    lambda d:d["controls"][0].update(cost=0),
    lambda d:d["controls"][0].update(id="=x"),
])
def test_reject_invalid_snapshots(client,mutate):
    d=example(client)
    mutate(d)
    assert client.post("/api/companies",json=d).status_code==400
    assert len(client.get("/api/scenarios").json())==3


def test_invalid_files(client):
    for fmt,raw in [("xlsx",b"bad"),("json",b"{}"),("csv",b"a,b"),("json",b"{"),
                    ("csv",b"company,budget,department,role,service,action,approved\nTest,40,IT,Team,App,View,maybe")]:
        r=upload(client,fmt,raw)
        assert r.status_code==400 and r.json()["error"]
    assert upload(client,"csv",b" "*2097153).status_code==413
    b=Workbook()
    b.active.append(HEADERS)
    b.active.append(EXAMPLE[0])
    b.active["B2"]="=1+5"
    stream=BytesIO()
    b.save(stream)
    assert "Row 2" in upload(client,"xlsx",stream.getvalue()).json()["error"]


def test_empty_catalogue_and_constraints(client):
    d=example(client)
    d.update(controls=[],tasks=[])
    chosen=client.post("/api/companies",json=d).json()
    config=dict(id=chosen["id"],budget=0)
    r=client.post("/api/evaluate",json=config).json()
    assert r["solver"]["plan"]==[] and r["solver"]["score"]==14
    series=client.post("/api/analytics",json=dict(config,required=["V01"])).json()
    assert len(series)==1 and not series[0]["solver"]["valid"] and series[0]["solver"]["score"] is None


def test_company_analytics_constraints(client):
    cfg=dict(id="demo",budget=6000,weights={"V01":30},required=["V01"])
    rows=client.post("/api/analytics",json=cfg).json()
    assert rows[0]["solver"]["status"]=="Infeasible"
    assert next(r for r in rows if r["budget"]==6000)["solver"]["plan"]==["A"]
    for protect,left in [(True,31),(False,26)]:
        points=client.post("/api/analytics",json=dict(id="aster",budget=25000,protect=protect)).json()
        assert next(r for r in points if r["budget"]==25000)["solver"]["score"]==left
