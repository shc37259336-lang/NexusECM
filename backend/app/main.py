from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api import (
    drawings,
    file_inventory,
    packages,
    projects,
    register_imports,
    revisions,
    search,
    validation,
)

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
app.include_router(packages.router)
app.include_router(search.router)
app.include_router(register_imports.router)
app.include_router(file_inventory.router)
app.include_router(validation.router)


@app.get("/health")
def health_check() -> dict[str, str]:
    return {"status": "ok"}
