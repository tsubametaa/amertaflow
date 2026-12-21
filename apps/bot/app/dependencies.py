from collections.abc import Generator

import duckdb
from fastapi import Header, HTTPException, Request, status

from .config import settings


async def verify_internal_token(
    x_internal_token: str | None = Header(default=None, alias="X-Internal-Token"),
) -> None:
    """Validasi token internal antara Next.js / n8n dan FastAPI."""
    if x_internal_token != settings.internal_api_token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or missing X-Internal-Token header",
        )


def get_duckdb_cursor(request: Request) -> Generator[duckdb.DuckDBPyConnection, None, None]:
    """
    Satu cursor per request dari parent connection `app.state.db`.
    Thread-safe untuk concurrent request di FastAPI tanpa buka koneksi MotherDuck berulang kali.
    """
    cur = request.app.state.db.cursor()
    try:
        yield cur
    finally:
        cur.close()
