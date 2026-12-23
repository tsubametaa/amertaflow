"""Compatibility exports for DuckDB analytics callers."""

from .sampling.connection import create_parent_duckdb_connection
from .sampling.source import load_scored_population, resolve_gl_path

__all__ = ["create_parent_duckdb_connection", "load_scored_population", "resolve_gl_path"]
