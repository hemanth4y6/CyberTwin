"""Rebuild the dashboard's independent, seeded benchmark evidence."""
import csv
import json
import statistics
import platform
from importlib.metadata import version
from datasets.generate import enterprise
from pathlib import Path
DATA = Path(__file__).resolve().parent
from backend.core.optimizer import Twin


def run():
    rows = []
    for n,issues in [(8,6),(12,8),(30,22)]:
        for seed in range(100,130):
            d = enterprise("bench","Benchmark",seed,6,issues,n)
            twin = Twin(d)
            cap = sum(c["cost"] for c in d["controls"])
            last = float("inf")
            for fraction in (0,10,25,50,100):
                budget = cap*fraction//100
                result = twin.compare(budget)
                solver = result["solver"]
                if solver["status"]!="Optimal" or solver["score"]>last or not solver["valid"]:
                    raise RuntimeError((n,seed,budget,solver))
                last = solver["score"]
                if "exact" in result:
                    exact = result["exact"]
                    assert (exact["score"],exact["cost"])==(solver["score"],solver["cost"])
                assert solver["score"]<=result["greedy"]["score"]
                for method,r in result.items():
                    rows.append(dict(controls=n,seed=seed,percent=fraction,budget=budget,method=method,
                        score=r["score"],violations=len(r["remaining"]),cost=r["cost"],ms=r["ms"],
                        blocked=len(r["blocked"]),optional=len(r["optional"]),status=r.get("status","Baseline"),
                        selected=" ".join(r["plan"])))
    with (DATA/"runs.csv").open("w",newline="",encoding="utf8") as f:
        w=csv.DictWriter(f,fieldnames=rows[0])
        w.writeheader()
        w.writerows(rows)
    summary = dict(python=platform.python_version(),ortools=version("ortools"),sizes=[])
    for n in (8,12,30):
        subset = [r for r in rows if r["controls"]==n]
        modes = {m:[r for r in subset if r["method"]==m] for m in ("baseline","greedy","solver","exact")}
        delta = [a["score"]-b["score"] for a,b in zip(modes["greedy"],modes["solver"])]
        item = dict(n=n,wins=sum(x>0 for x in delta),ties=delta.count(0),median=statistics.median(delta),
                    exact=len(modes["exact"]),series={},time={})
        for k,group in modes.items():
            if not group:
                continue
            item["series"][k]=[round(statistics.mean(r["score"] for r in group if r["percent"]==x),2)
                                for x in (0,10,25,50,100)]
            times=[r["ms"] for r in group]
            item["time"][k]=[round(statistics.median(times),3),round(statistics.quantiles(times,n=100,method="inclusive")[94],3)]
        summary["sizes"].append(item)
    (DATA/"benchmark.json").write_text(json.dumps(summary,indent=2),encoding="utf8")
    print(summary)


if __name__=="__main__":
    run()
