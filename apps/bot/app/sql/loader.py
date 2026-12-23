from functools import lru_cache
from pathlib import Path
import re


SQL_ROOT = Path(__file__).resolve().parent
_IDENTIFIER_RE = re.compile(r"^[A-Za-z_][A-Za-z0-9_]*$")


def validate_sql_identifier(name: str) -> str:
    if not _IDENTIFIER_RE.match(name):
        raise ValueError(f"Identifier SQL tidak valid: {name!r}")
    return name


@lru_cache(maxsize=64)
def load_sql(relative_path: str) -> str:
    """Load and cache a .sql template confined to app/sql/."""
    resolved = (SQL_ROOT / relative_path).resolve()
    if SQL_ROOT not in resolved.parents or resolved.suffix.lower() != ".sql":
        raise ValueError("Path file SQL harus berada di dalam app/sql/ dan berekstensi .sql.")
    if not resolved.is_file():
        raise FileNotFoundError(f"File SQL tidak ditemukan: {relative_path}")
    return resolved.read_text(encoding="utf-8").strip()


def render_sql(relative_path: str, **params: str) -> str:
    template = load_sql(relative_path)
    return template.format(**params)
