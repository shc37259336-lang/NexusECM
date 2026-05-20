from fastapi import FastAPI

app = FastAPI(title="Nexus Engineering Configuration Management Platform")


@app.get("/health")
def health_check() -> dict[str, str]:
    return {"status": "ok"}
