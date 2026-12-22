# [BLOCKCHAIN 02] Integrasi `web3.py` v8 & FastAPI (`apps/bot`)

> **Target File Kode:** `apps/bot/app/config.py`, `apps/bot/app/services/chain_client.py`, `apps/bot/app/routers/integrity.py`, `apps/bot/app/schemas/audit.py`
> **Referensi Terverifikasi Context7:** `web3.py` (`/apeworx/web3.py`)

`web3 8.0.0` sudah terinstall di `apps/bot/.venv`.

---

## 1. Tambahan Field di `apps/bot/app/config.py`

Tambahkan 3 field opsional pada `Settings`:
```python
blockchain_rpc_url: str = "http://127.0.0.1:8545"
audit_contract_address: str = ""
blockchain_anchor_private_key: str = ""
audit_doc_key_salt: str = "dev-salt-change-me"
```

---

## 2. Helper `apps/bot/app/services/chain_client.py`

Keputusan teknis penting dari docs Context7 (`/apeworx/web3.py`):
- **Penandatanganan lokal (`sign_transaction` + `send_raw_transaction`)**: lebih aman dan portabel dibanding `.transact()` karena bekerja sama baiknya di Anvil maupun testnet publik.
- **Exception hierarchy `web3.py`**:
  - `ProviderConnectionError`: node Anvil belum menyala.
  - `ContractCustomError` / `ContractLogicError`: revert dari kontrak (mis. `AlreadyAnchored`, `Unauthorized`).
  - `TimeExhausted`: timeout menunggu transaksi masuk blok (subclass dari `Web3Exception`, bukan `TimeoutError`).
- **Privacy `docKey`**: selalu derivasi `bytes32` memakai `SHA-256(salt + ":" + doc_id)` agar nomor dokumen mentah tidak pernah tertulis on-chain.

```python
import hashlib
import json
from enum import IntEnum
from pathlib import Path

from web3 import Web3
from web3.exceptions import (
    ContractCustomError,
    ContractLogicError,
    ProviderConnectionError,
    TimeExhausted,
    Web3RPCError,
)

from ..config import REPO_ROOT, settings

ABI_PATH = REPO_ROOT / "blockchain" / "out" / "AuditAnchor.sol" / "AuditAnchor.json"


class DocCategory(IntEnum):
    IOT_RECEIVING = 0
    SOURCE_BUNDLE = 1
    MINI_PDF_KKA = 2
    GL_SNAPSHOT = 3


def compute_doc_key(doc_id: str) -> bytes:
    """Turunkan bytes32 anonim dari doc_id agar ID asli tidak terbuka di Blockchain."""
    return hashlib.sha256(f"{settings.audit_doc_key_salt}:{doc_id}".encode("utf-8")).digest()


def _load_contract(w3: Web3):
    if not settings.audit_contract_address:
        raise RuntimeError("AUDIT_CONTRACT_ADDRESS belum diatur di .env")
    if not ABI_PATH.exists():
        raise FileNotFoundError(f"ABI tidak ditemukan: {ABI_PATH}. Jalankan `forge build` dulu.")
    artifact = json.loads(ABI_PATH.read_text(encoding="utf-8"))
    checksum_addr = Web3.to_checksum_address(settings.audit_contract_address)
    return w3.eth.contract(address=checksum_addr, abi=artifact["abi"])


def _get_web3() -> Web3:
    w3 = Web3(Web3.HTTPProvider(settings.blockchain_rpc_url, request_kwargs={"timeout": 5}))
    if not w3.is_connected():
        raise ProviderConnectionError(f"Tidak bisa terhubung ke RPC {settings.blockchain_rpc_url}")
    return w3


def anchor_document_hash(doc_id: str, sha256_hex: str, category: DocCategory) -> dict:
    if not settings.blockchain_anchor_private_key:
        raise RuntimeError("BLOCKCHAIN_ANCHOR_PRIVATE_KEY belum diatur di .env")
    w3 = _get_web3()
    contract = _load_contract(w3)
    account = w3.eth.account.from_key(settings.blockchain_anchor_private_key)
    doc_key = compute_doc_key(doc_id)
    content_hash = bytes.fromhex(sha256_hex)

    try:
        tx = contract.functions.anchorHash(doc_key, content_hash, int(category)).build_transaction(
            {
                "from": account.address,
                "nonce": w3.eth.get_transaction_count(account.address),
                "chainId": w3.eth.chain_id,
            }
        )
        signed = w3.eth.account.sign_transaction(tx, settings.blockchain_anchor_private_key)
        tx_hash = w3.eth.send_raw_transaction(signed.raw_transaction)
        receipt = w3.eth.wait_for_transaction_receipt(tx_hash, timeout=60)
        return {
            "status": "ANCHORED" if receipt["status"] == 1 else "FAILED",
            "tx_hash": receipt["transactionHash"].hex(),
            "block_number": receipt["blockNumber"],
            "doc_key_hex": doc_key.hex(),
        }
    except (ContractCustomError, ContractLogicError) as exc:
        return {"status": "CONTRACT_REVERT", "detail": str(exc.message or exc)}
    except (TimeExhausted, Web3RPCError) as exc:
        return {"status": "RPC_ERROR", "detail": str(exc)}


def verify_document_hash(doc_id: str, sha256_hex: str) -> dict:
    try:
        w3 = _get_web3()
        contract = _load_contract(w3)
        doc_key = compute_doc_key(doc_id)
        content_hash = bytes.fromhex(sha256_hex)
        is_valid, anchored_at, category = contract.functions.verifyHash(doc_key, content_hash).call()
        if anchored_at == 0:
            return {"chain_status": "NOT_ANCHORED", "hash_verified": False, "anchored_at": 0}
        return {
            "chain_status": "VERIFIED" if is_valid else "TAMPERED",
            "hash_verified": bool(is_valid),
            "anchored_at": int(anchored_at),
            "category": DocCategory(category).name,
        }
    except (ProviderConnectionError, FileNotFoundError, RuntimeError, Web3RPCError) as exc:
        # Fail-soft: proses vouching utama tetap berjalan saat mode offline/tanpa Anvil
        return {"chain_status": "RPC_UNAVAILABLE", "hash_verified": False, "detail": str(exc)}
```

> **Catatan `batchAnchorHashes`:** Saat `iot_simulator.py` atau batch vouching mengunci banyak item sekaligus, panggil `contract.functions.batchAnchorHashes(doc_keys, content_hashes, categories)` memakai pola `build_transaction` + `sign_transaction` + `send_raw_transaction` yang sama (1 transaksi = jauh lebih cepat).

---

## 3. Kontrak Endpoint FastAPI (`apps/bot/app/routers/integrity.py`)

Tambahkan validasi panjang hex SHA-256 (`64` karakter) pada `IntegrityVerifyRequest` di `apps/bot/app/schemas/audit.py`:
```python
sha256_hash: str = Field(..., min_length=64, max_length=64, pattern=r"^[0-9a-fA-F]{64}$")
```

Endpoint yang diekspos (dilindungi header `X-Internal-Token`):
- **`POST /api/v1/integrity/verify`**:
  - Jalankan `verify_document_hash(payload.document_id, payload.sha256_hash)`.
  - Jika `payload.po_number` ada, jalankan `find_iot_receiving_log` + `check_quantity_and_cutoff` dari `iot_verifier.py`.
  - Gunakan `def` (sync) agar panggilan HTTP RPC sinkron `web3.py` berjalan di *threadpool* FastAPI tanpa memblokir event loop.
- **`POST /api/v1/integrity/anchor`** *(opsional, untuk n8n/internal saat menerima bundle PDF & Mini-PDF)*:
  - Terima `document_id`, `sha256_hash`, `category` (`source_bundle` / `mini_pdf_kka`) lalu panggil `anchor_document_hash`.

Format respons seragam `/api/v1/integrity/verify`:
```json
{
  "document_id": "SMP-2026-001",
  "blockchain": {
    "chain_status": "VERIFIED",
    "hash_verified": true,
    "anchored_at": 1766421730,
    "category": "SOURCE_BUNDLE"
  },
  "iot_match": {
    "iot_status": "MATCHED",
    "cutoff_ok": true,
    "qty_variance": 0.0
  },
  "overall_integrity": "PASS"
}
```
Aturan `overall_integrity`: `TAMPERED` -> `FAIL_TAMPER`; `cutoff_ok == false` atau `qty_variance != 0` -> `REVIEW_REQUIRED`; `VERIFIED` + `MATCHED` -> `PASS`; `RPC_UNAVAILABLE` -> `DEGRADED_CHECK_MANUAL`.
