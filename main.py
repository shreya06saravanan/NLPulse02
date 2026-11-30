"""NLPulse API and web app, served from one port."""
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import FileResponse

from . import config
from .db import init_schema, tx
from .routers import appointments, assist, auth, care, doctors, profiles, reports
from .seed import seed

@asynccontextmanager
async def lifespan(_: FastAPI):
    init_schema()
    seed()
    yield

app = FastAPI(title="NLPulse API", version="1.0.0", lifespan=lifespan,
              docs_url="/api/docs", openapi_url="/api/openapi.json", redoc_url=None)
for module in (auth, doctors, appointments, reports, assist, care, profiles):
    app.include_router(module.router)

@app.middleware("http")
async def security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Permissions-Policy"] = "camera=(self), microphone=(self), geolocation=(self)"
    if request.url.path.startswith("/api/"):
        response.headers["Cache-Control"] = "no-store"
    return response

@app.get("/api/health")
def health():
    with tx() as db:
        db.execute("SELECT 1")
    return {"status": "ok"}

STATIC = Path(config.STATIC_DIR).resolve()

@app.get("/{path:path}", include_in_schema=False)
def web_app(path: str):
    if path.startswith("api/"):
        raise HTTPException(404, "Not found.")
    target = (STATIC / path).resolve()
    if path and target.is_file() and STATIC in target.parents:
        return FileResponse(target)
    return FileResponse(STATIC / "index.html", headers={"Cache-Control": "no-cache"})
