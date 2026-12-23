from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

BOT_DIR = Path(__file__).resolve().parents[1]
REPO_ROOT = Path(__file__).resolve().parents[3]


class Settings(BaseSettings):
    app_name: str = "Audit Vouching Bot (AI & Analytics Engine)"
    internal_api_token: str = "dev-secret-change-me"
    cors_origin: str = "http://localhost:3000"

    # Database 2: MotherDuck (Cloud DuckDB untuk 100% populasi GL Big Data)
    # Jika motherduck_token kosong, fallback otomatis ke DuckDB in-memory lokal.
    motherduck_token: str = ""
    motherduck_database: str = "audit_vouching"

    # Blockchain Local Node (proteksi sekunder integritas hash SHA-256)
    blockchain_rpc_url: str = "http://127.0.0.1:8545"
    audit_contract_address: str = ""

    # Default Materiality Thresholds (Rupiah) - tetap bisa di-override auditor per request
    default_overall_materiality: float = 100_000_000.0
    default_performance_materiality: float = 50_000_000.0
    default_clearly_trivial: float = 3_000_000.0
    max_pdf_upload_mb: int = 100
    ocr_job_ttl_seconds: int = 900

    model_config = SettingsConfigDict(
        env_file=(REPO_ROOT / ".env", BOT_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

settings = Settings()
