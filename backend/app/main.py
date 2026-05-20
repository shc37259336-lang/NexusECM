from fastapi import FastAPI

from app.api import drawings, projects, revisions

app = FastAPI(title="Nexus Engineering Configuration Management Platform")
app.include_router(projects.router)
app.include_router(drawings.router)
app.include_router(revisions.router)


@app.get("/health")
def health_check() -> dict[str, str]:
    return {"status": "ok"}
