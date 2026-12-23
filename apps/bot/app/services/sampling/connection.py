import os

import duckdb

from ...config import settings


def create_parent_duckdb_connection() -> duckdb.DuckDBPyConnection:
    token = settings.motherduck_token or os.environ.get("MOTHERDUCK_TOKEN", "")
    if token:
        return duckdb.connect(
            f"md:{settings.motherduck_database}",
            config={"motherduck_token": token},
        )
    return duckdb.connect()
