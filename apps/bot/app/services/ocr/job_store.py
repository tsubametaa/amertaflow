import threading
import time
from dataclasses import dataclass, field
from uuid import uuid4

from ...config import settings


@dataclass
class JobRecord:
    job_id: str
    created_at: float
    expires_at: float
    status: str = "processing"
    processed_pages: int = 0
    total_pages: int = 0
    result: dict | None = None
    mini_pdf: bytes | None = None
    error: str | None = None
    lock: threading.RLock = field(default_factory=threading.RLock, repr=False)


class JobStore:
    def __init__(self, ttl_seconds: int = 900) -> None:
        self.ttl_seconds = ttl_seconds
        self._jobs: dict[str, JobRecord] = {}
        self._lock = threading.RLock()
        self._stop = threading.Event()
        threading.Thread(target=self._cleanup_loop, daemon=True).start()

    def create(self, total_pages: int = 0) -> str:
        now = time.monotonic()
        job_id = uuid4().hex
        with self._lock:
            self._jobs[job_id] = JobRecord(job_id, now, now + self.ttl_seconds, total_pages=total_pages)
        return job_id

    def set_progress(self, job_id: str, processed_pages: int, total_pages: int) -> None:
        job = self._get_live(job_id)
        if job:
            with job.lock:
                job.processed_pages = processed_pages
                job.total_pages = total_pages

    def complete(self, job_id: str, result: dict, mini_pdf: bytes) -> None:
        job = self._get_live(job_id)
        if job:
            with job.lock:
                job.status = "completed"
                job.result = result
                job.mini_pdf = mini_pdf
                job.processed_pages = job.total_pages

    def fail(self, job_id: str, message: str) -> None:
        job = self._get_live(job_id)
        if job:
            with job.lock:
                job.status = "failed"
                job.error = message
                job.mini_pdf = None

    def get(self, job_id: str) -> dict | None:
        job = self._get_live(job_id)
        if not job:
            return None
        with job.lock:
            return {
                "job_id": job.job_id,
                "status": job.status,
                "processed_pages": job.processed_pages,
                "total_pages": job.total_pages,
                "result": job.result,
                "error": job.error,
            }

    def take_mini_pdf(self, job_id: str) -> bytes | None:
        job = self._get_live(job_id)
        if not job:
            return None
        with job.lock:
            content = job.mini_pdf
            job.mini_pdf = None
            if content is not None and job.result is not None:
                job.result.get("mini_pdf", {})["available"] = False
            return content

    def _get_live(self, job_id: str) -> JobRecord | None:
        with self._lock:
            job = self._jobs.get(job_id)
            if job and job.expires_at <= time.monotonic():
                self._jobs.pop(job_id, None)
                return None
            return job

    def purge_expired(self) -> None:
        now = time.monotonic()
        with self._lock:
            expired = [job_id for job_id, job in self._jobs.items() if job.expires_at <= now]
            for job_id in expired:
                self._jobs.pop(job_id, None)

    def _cleanup_loop(self) -> None:
        while not self._stop.wait(min(60, max(1, self.ttl_seconds // 4))):
            self.purge_expired()


job_store = JobStore(settings.ocr_job_ttl_seconds)
