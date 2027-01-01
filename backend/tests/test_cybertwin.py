"""Regression, consistency, benchmark and local HTTP tests."""
import csv
import json
from copy import deepcopy
import pytest
from backend.main import app
from backend.services.evaluation import CATALOG
from fastapi.testclient import TestClient
from backend.core.optimizer import Twin
from datasets.generate import demo, enterprise
from experiments.run import DATA


@pytest.mark.parametrize("budget,score,plan",[
    (0,18,[]),(2999,18,[]),(4000,10,["A"]),(6000,8,["B","C"]),(10000,0,["A","B","C"])
])
def test_known_plans(budget,score,plan):
    t = Twin(demo())
    r = t.solve(budget)
    assert r["plan"] == plan and r["score"] == score
    assert r["status"]=="Optimal" and r["valid"]


def test_policy_tradeoffs():
    t = Twin(demo())
    assert t.greedy(6000)["plan"]==["A"]
    assert t.simulate(["D"],6000)["blocked"]==["Release payroll"]
    assert not t.simulate(["D"],6000)["valid"]
    assert t.simulate(["E","A","E"],12000)["score"]==5
    assert t.simulate(["E","A","E"],12000)["cost"]==12000
    assert not t.simulate(["E"],6000)["valid"]
    assert t.simulate([],0)["score"]==18
    assert len(t.graph.edges)==5


def test_required_and_priority():
    t=Twin(demo(),required=["V01"])
    assert t.solve(3000)["status"]=="Infeasible"
    assert t.solve(6000)["plan"]==["A"]
    assert not t.greedy(3000)["valid"]
    assert Twin(demo(),{"V01":12}).solve(6000)["plan"]==["A"]
    assert Twin(demo(),{"V01":12},objective="count").solve(6000)["plan"]==["B","C"]


def test_monotonic_and_independent():
    t=Twin(demo())
    last=18
    for budget in range(0,15001,500):
        s=t.solve(budget)
        assert s["score"]<=last
        last=s["score"]
        assert s["cost"]<=budget and not s["blocked"]
        assert s["score"]<=t.greedy(budget)["score"]
        assert s["score"]==t.exhaustive(budget)["score"]


@pytest.mark.parametrize("objective",["count","weighted"])
@pytest.mark.parametrize("scenario",["nova","demo"])
def test_optimality(scenario,objective):
    d=CATALOG[scenario]
    before=deepcopy(d)
    t=Twin(d,objective=objective)
    for budget in [0,3000,6500,9500,17000,35000,100000]:
        s,e=t.solve(budget),t.exhaustive(budget)
        assert (s["value"],s["cost"],len(s["plan"]))==(e["value"],e["cost"],len(e["plan"]))
    assert before==d


def test_bad_data():
    for bad in [{"role":"unknown"},{"weight":-1},{"id":"P02"},{"current":False}]:
        d=demo()
        d["permissions"][0].update(bad)
        with pytest.raises(ValueError):
            Twin(d)
    with pytest.raises(ValueError):
        Twin(enterprise()).exhaustive(5)
    with pytest.raises(ValueError):
        Twin(demo()).simulate(["A"],-1)
    with pytest.raises(ValueError):
        Twin(demo()).simulate(["Z"],0)


def test_benchmark_evidence():
    with (DATA/"runs.csv").open(encoding="utf8") as f:
        rows=list(csv.DictReader(f))
    summary=json.loads((DATA/"benchmark.json").read_text(encoding="utf8"))
    assert len(rows)==1650
    assert all(int(r["cost"])<=int(r["budget"]) and int(r["blocked"])==0 for r in rows)
    for item in summary["sizes"]:
        subset=[r for r in rows if int(r["controls"])==item["n"]]
        groups={}
        for r in subset:
            groups.setdefault((r["seed"],r["percent"]),{})[r["method"]]=r
        assert len(groups)==150
        wins=0
        for pair in groups.values():
            s=pair["solver"]
            assert s["status"]=="Optimal"
            assert int(s["score"])<=int(pair["greedy"]["score"])
            wins+=int(s["score"])<int(pair["greedy"]["score"])
            if item["n"]<=12:
                assert (s["score"],s["cost"])==(pair["exact"]["score"],pair["exact"]["cost"])
        assert wins==item["wins"] and item["ties"]==150-wins


@pytest.fixture
def client(tmp_path):
    original=app.state.database
    try:
        app.state.database=tmp_path/"runs.sqlite3"
        with TestClient(app) as client:
            yield client
    finally:
        app.state.database=original


def test_application(client):
    for url in ("/","/mark.svg","/inter.woff2",
                "/api/scenarios","/api/data/runs.csv","/api/data/benchmark.json"):
        assert client.get(url).status_code==200
    assert client.get("/api/data/history.sqlite3").status_code==404
    for d in client.get("/api/scenarios").json():
        result=client.post("/api/evaluate",json=dict(id=d["id"],budget=d["budget"],protect=True)).json()
        assert result["solver"]["valid"] and not result["solver"]["optional"]
        assert not result["solver"]["blocked"]


def test_history(client):
    assert client.get("/api/history").json()==[]
    config=dict(id="demo",plan=["D"],method="manual",budget=6000)
    assert client.post("/api/history",json=config).status_code==201
    record=client.get("/api/history").json()[0]
    assert record["config"]==config and record["results"]["manual"]["blocked"]==["Release payroll"]
    assert client.post("/api/history",json=dict(id="demo",budget=0,required=["V01"])).status_code==400


@pytest.mark.parametrize("overrides",[{"budget":-1},{"budget":0.1},{"budget":True},{"plan":["unknown"]},
    {"weights":{"V01":0}},{"id":"unknown"},{"objective":"anything"},{"required":["P01"]}])
def test_invalid_requests(client,overrides):
    assert client.post("/api/evaluate",json={"id":"demo","budget":6000,**overrides}).status_code==400
