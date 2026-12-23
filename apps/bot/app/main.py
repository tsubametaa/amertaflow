from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import settings
from .routers import analytics, integrity, ocr
from .services.sampling.connection import create_parent_duckdb_connection


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Satu parent connection per proses (hemat latency handshake MotherDuck)
    app.state.db = create_parent_duckdb_connection()
    try:
        yield
    finally:
        app.state.db.close()  # otomatis menutup seluruh cursor turunannya


app = FastAPI(
    title=settings.app_name,
    version="0.1.0",
    description="Local AI, Big Data Analytics (MotherDuck/DuckDB), Offline OCR (RapidOCR), and IoT-Blockchain Integrity Engine.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.cors_origin],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register modular routers (mengikuti pola Bigger Applications dari docs FastAPI)
app.include_router(analytics.router, prefix="/api/v1/analytics", tags=["Analytics (MindBridge-like)"])
app.include_router(ocr.router, prefix="/api/v1/ocr", tags=["Local OCR (Offline)"])
app.include_router(integrity.router, prefix="/api/v1/integrity", tags=["IoT & Blockchain Integrity"])


@app.get("/health", tags=["Health"])
async def health_check() -> dict[str, str]:
    db_mode = "motherduck" if settings.motherduck_token else "local_duckdb"
    return {"status": "ok", "service": settings.app_name, "analytics_db": db_mode}
