from fastapi import APIRouter, Request, HTTPException
from fastapi.responses import FileResponse, Response
from starlette.concurrency import run_in_threadpool
from ..database import history
from ..models.settings import Settings
from ..services.evaluation import ROOT, CATALOG, evaluate, make_twin
from ..services import companies, imports

router = APIRouter(prefix="/api")


@router.get("/scenarios")
def scenarios(request: Request):
    return list(CATALOG.values()) + companies.snapshots(request.app.state.database)


@router.get("/companies/archived")
def archived(request: Request):
    return companies.snapshots(request.app.state.database, True)


@router.post("/companies/archive")
def archive(change: companies.Archive, request: Request):
    return companies.archive(request.app.state.database,change)


@router.post("/companies")
def store_company(data: dict,request: Request):
    return companies.save(request.app.state.database,data)


@router.post("/companies/preview/{fmt}")
async def preview_company(fmt: str, request: Request):
    return await run_in_threadpool(imports.preview, fmt, await request.body())


@router.get("/templates/company.{fmt}")
def template(fmt: str):
    content,mime = imports.template(fmt)
    return Response(content,media_type=mime,headers={
        "Content-Disposition":f'attachment; filename="CyberTwin-template.{fmt}"'})


@router.get("/data/{filename}")
def data(filename: str, request: Request):
    if filename in ("runs.csv","benchmark.json"):
        return FileResponse(ROOT/"experiments"/filename,filename=filename if filename.endswith(".csv") else None)
    if filename in {name+".json" for name in CATALOG}:
        return FileResponse(ROOT/"datasets"/filename)
    if filename.startswith("co_") and filename.endswith(".json"):
        return companies.get(request.app.state.database,filename[:-5])
    raise HTTPException(404)


def current(request, settings):
    return companies.get(request.app.state.database,settings.id,settings.revision)


@router.post("/evaluate")
def compare(settings: Settings,request: Request):
    return evaluate(settings,current(request,settings))


@router.post("/analytics")
def analytics(settings: Settings,request: Request):
    snapshot = current(request,settings)
    twin = make_twin(settings,snapshot)
    cap = min(10_000_000,sum(c["cost"] for c in snapshot["controls"]))
    budgets = sorted({settings.budget, *(cap*p//100 for p in (0,10,25,50,100))})
    rows = []
    for budget in budgets:
        row = {"budget":budget}
        for key,fn in [("greedy",twin.greedy), ("solver",twin.solve)]:
            result=fn(budget)
            row[key]={k:result.get(k) for k in ("valid","cost","score","status","plan")}
            row[key]["remaining"]=len(result["remaining"]) if result["valid"] else None
        rows.append(row)
    return rows


@router.get("/history")
def runs(request: Request):
    return history.list_runs(request.app.state.database)


@router.post("/history",status_code=201)
def save(request: Request,settings: Settings):
    d = current(request,settings)
    result = evaluate(settings,d)
    if "plan" not in result[settings.method]:
        raise ValueError("No plan to save")
    record = dict(config=settings.model_dump(exclude_unset=True),
                  results=result,revision=d["revision"],name=d["name"])
    if d["id"] not in CATALOG:
        record["snapshot"]=d
    return history.insert(request.app.state.database,record)
