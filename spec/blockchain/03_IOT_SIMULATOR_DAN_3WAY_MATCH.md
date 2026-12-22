# [BLOCKCHAIN 03] Simulator Sensor IoT, 3-Way Match & Tamper Test

> **Target File Kode:** `blockchain/scripts/iot_simulator.py` & `apps/bot/app/services/iot_verifier.py`
> **Output Data:** `data/iot_logs/receiving_2026.json`

## 1. Skema Log IoT & Canonical Hashing

Agar hash SHA-256 tidak berubah hanya karena urutan key JSON atau spasi berbeda, **wajib hitung hash dari Canonical JSON** (`sort_keys=True, separators=(",", ":")`) dan **kecualikan field `payload_sha256` itu sendiri**:

```python
import hashlib
import json

def compute_iot_payload_sha256(event: dict) -> str:
    body = {k: v for k, v in event.items() if k != "payload_sha256"}
    canonical = json.dumps(body, sort_keys=True, separators=(",", ":")).encode("utf-8")
    return hashlib.sha256(canonical).hexdigest()
```

Contoh 1 baris log di `data/iot_logs/receiving_2026.json`:
```json
{
  "event_id": "IOT-RCV-2026-001",
  "po_number": "PO/2026/08/0142",
  "device_id": "GATE-A-RFID-01",
  "received_timestamp": "2026-08-17T14:22:10+07:00",
  "measured_weight_kg": 1200.5,
  "qty_units": 50.0,
  "unit": "PCS",
  "payload_sha256": "<64-char-hex>"
}
```

> **Privasi:** Log IoT di atas tidak menyimpan harga satuan maupun nama vendor, hanya identitas operasional gudang (`po_number`, `qty`, `weight`, `timestamp`, `device_id`).

---

## 2. Skenario di `blockchain/scripts/iot_simulator.py`

Script simulator harus menghasilkan **4 kelompok skenario** sekaligus untuk keperluan pengujian teknis & Bab 4 Skripsi (sinkron dengan `spec/testing/01_DATASET_TESTING_DAN_SKRIPSI.md`):

| Skenario | Jumlah | Perilaku Simulator | Hasil Audit yang Diharapkan |
| :--- | :---: | :--- | :--- |
| **Valid (Normal)** | 20 | `received_timestamp <= invoice_date`, `qty` cocok PO, di-anchor on-chain | `VERIFIED` + `MATCHED` -> `PASS` |
| **Cut-off Error** | 5 | `received_timestamp` jatuh di Januari tahun berikutnya (dicatat Desember) | `cutoff_ok: false` -> `REVIEW_REQUIRED` |
| **Qty Variance** | 5 | `qty_units` fisik berbeda dari jumlah yang ditagih di Invoice/PO | `qty_variance != 0` -> `REVIEW_REQUIRED` |
| **Fictitious (Tanpa Fisik)** | 5 | Sengaja **tidak dibuatkan** log IoT & tidak di-anchor | `MISSING_IOT_LOG` + `NOT_ANCHORED` |
| **Tampered (Pasca-Anchor)** | 3 | Di-anchor pakai nilai asli, lalu 1 angka `qty_units` diubah di file JSON | `chain_status: "TAMPERED"` -> `FAIL_TAMPER` |

Jalankan simulator:
```powershell
cd apps\bot
.\.venv\Scripts\python.exe ..\..\blockchain\scripts\iot_simulator.py --anchor
```
Gunakan flag `--anchor` saat `anvil` menyala (pakai `batchAnchorHashes` agar 33 log valid terkunci dalam 1 transaksi). Tanpa `--anchor`, script hanya menulis file JSON untuk testing lokal.

---

## 3. Logika 3-Way Match (`apps/bot/app/services/iot_verifier.py`)

```python
import json
from datetime import date, datetime
from pathlib import Path

from ..config import REPO_ROOT
from .chain_client import verify_document_hash

IOT_LOG_FILE = REPO_ROOT / "data" / "iot_logs" / "receiving_2026.json"


def find_iot_receiving_log(po_number: str) -> dict | None:
    if not IOT_LOG_FILE.exists():
        return None
    events = json.loads(IOT_LOG_FILE.read_text(encoding="utf-8"))
    for event in events:
        if event.get("po_number") == po_number:
            return event
    return None


def check_quantity_and_cutoff(
    expected_qty: float | None,
    transaction_date: str | None,
    cutoff_date: str | None,
    iot_record: dict | None,
) -> dict:
    if iot_record is None:
        return {"iot_status": "MISSING_IOT_LOG", "cutoff_ok": False, "qty_variance": None}

    rcv_date = datetime.fromisoformat(iot_record["received_timestamp"]).date()
    limit_date = date.fromisoformat(cutoff_date or transaction_date) if (cutoff_date or transaction_date) else None
    cutoff_ok = True if limit_date is None else rcv_date <= limit_date

    qty_variance = None
    if expected_qty is not None:
        qty_variance = round(float(iot_record["qty_units"]) - float(expected_qty), 4)

    matched = cutoff_ok and (qty_variance is None or abs(qty_variance) == 0)
    return {
        "iot_status": "MATCHED" if matched else "DISCREPANCY",
        "received_date": rcv_date.isoformat(),
        "cutoff_ok": cutoff_ok,
        "qty_variance": qty_variance,
    }
```

### Validasi Ganda Log IoT terhadap Blockchain
Saat memeriksa log IoT dari disk, **hitung ulang `compute_iot_payload_sha256(iot_record)`** lalu bandingkan ke Blockchain via `verify_document_hash(iot_record["event_id"], recomputed_hash)`. Jangan langsung percaya field `payload_sha256` yang tertulis di file JSON karena penyerang/klien bisa mengedit keduanya bersamaan!

---

## 4. Checklist Pengujian Akhir (Bahan Bukti Bab 4 Skripsi)

- [ ] `forge test -vv` di `blockchain/` lulus semua (valid, tampered, `AlreadyAnchored`, `Unauthorized`).
- [ ] `anvil --state blockchain/state.json` di-restart -> record yang sudah di-anchor tetap terbaca `VERIFIED`.
- [ ] Tamper test end-to-end: ubah `qty_units` dari `50.0` menjadi `51.0` di `data/iot_logs/receiving_2026.json` -> `POST /api/v1/integrity/verify` mengembalikan `chain_status: "TAMPERED"` dan `overall_integrity: "FAIL_TAMPER"`.
- [ ] Offline graceful test: matikan `anvil` -> endpoint `/api/v1/integrity/verify` tidak crash 500, melainkan mengembalikan `RPC_UNAVAILABLE` & `DEGRADED_CHECK_MANUAL`.
- [ ] Privacy check: inspeksi event log & state kontrak via `cast` -> tidak ada string nama vendor, NPWP, atau nominal rupiah.
