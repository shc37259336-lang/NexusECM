from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api import drawings, projects, revisions

app = FastAPI(title="Nexus Engineering Configuration Management Platform")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(projects.router)
app.include_router(drawings.router)
app.include_router(revisions.router)


@app.get("/health")
def health_check() -> dict[str, str]:
    return {"status": "ok"}
