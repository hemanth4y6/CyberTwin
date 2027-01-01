"""Start with python -m backend.main. The built client is optional for API development."""
import argparse
import threading
import webbrowser
import uvicorn
from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from starlette.middleware.trustedhost import TrustedHostMiddleware
from .api.routes import router
from .services.evaluation import ROOT

app = FastAPI(title="CyberTwin",version="2.0",docs_url=None,redoc_url=None,openapi_url="/api/openapi.json")
app.add_middleware(TrustedHostMiddleware,allowed_hosts=["localhost","127.0.0.1","testserver"])
app.state.database = ROOT/"backend/database/history.sqlite3"


@app.middleware("http")
async def local_only(request: Request,call_next):
    if request.method=="POST":
        upload = request.url.path.startswith("/api/companies/preview/")
        expected = "application/octet-stream" if upload else "application/json"
        if request.headers.get("content-type","").split(";")[0]!=expected:
            return JSONResponse({"error":f"Expected {expected}"},415)
        limit = 2_097_152 if upload or request.url.path == "/api/companies" else 131072
        if int(request.headers.get("content-length") or 0)>limit or len(await request.body())>limit:
            return JSONResponse({"error":"File too large. Company files must be 2 MB or smaller."},413)
    response = await call_next(request)
    response.headers["Cache-Control"]="no-store" if request.url.path.startswith("/api") else "no-cache"
    response.headers["Content-Security-Policy"]=("default-src 'self'; frame-ancestors 'none'; object-src 'none'; "
        "style-src 'self' 'unsafe-inline'; img-src 'self' data:")
    return response


@app.exception_handler(RequestValidationError)
@app.exception_handler(ValueError)
async def invalid(request,exc):
    msg="Invalid settings. Check budget, scenario and selections." if isinstance(exc,RequestValidationError) else str(exc)
    return JSONResponse({"error":msg},400)


app.include_router(router)
dist=ROOT/"frontend/dist"
if dist.is_dir():
    app.mount("/",StaticFiles(directory=dist,html=True),name="frontend")


if __name__=="__main__":
    args=argparse.ArgumentParser()
    args.add_argument("--port",type=int,default=8765)
    args.add_argument("--open",action="store_true")
    options=args.parse_args()
    if options.open:
        threading.Timer(1,webbrowser.open,args=(f"http://127.0.0.1:{options.port}/",)).start()
    uvicorn.run(app,host="127.0.0.1",port=options.port)
