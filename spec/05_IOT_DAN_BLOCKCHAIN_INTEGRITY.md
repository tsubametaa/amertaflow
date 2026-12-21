# Fitur 5 — Verifikasi Fisik IoT & Segel Integritas Blockchain (`blockchain/` & `apps/bot`)

> **Referensi Terverifikasi Context7:**
> - **web3.py** (`/apeworx/web3.py`) — `ContractFunction.call()`, `ContractFunction.transact()`, `web3.eth.wait_for_transaction_receipt()`

## Tujuan Fitur
Menambahkan **2 lapisan penguat keandalan bukti audit (SA 500)**:
1. **IoT Receiving Verifier (`apps/bot/app/services/iot_verifier.py`)**: mencocokkan transaksi pembelian/persediaan terhadap log penerimaan barang fisik di gudang (3-Way / 4-Way Match: `GL vs Dokumen Pilihan Auditor vs Log Fisik IoT`).
2. **Blockchain Hash Anchoring (`blockchain/` + `apps/bot/app/services/chain_client.py`)**: proteksi **sekunder** anti-pengubahan dokumen/log menggunakan sidik jari digital **`SHA-256` + timestamp**.

> **Aturan Kerahasiaan Wajib (Prioritas #1):**  
> **JANGAN PERNAH** menyimpan isi dokumen, nama vendor, NPWP, atau nominal rupiah ke dalam Blockchain! Yang dicatat on-chain hanyalah **`docId` (kode anonim)**, **`bytes32 sha256Hash`**, dan **`timestamp`**.

---

## 1. Smart Contract Mini (`blockchain/contracts/AuditAnchor.sol`)

Buat 1 file Solidity ringkas (~35 baris) yang dijalankan di testnet lokal ringan (**Anvil** / **Hardhat** — cukup ~50–150 MB RAM):

```solidity
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

contract AuditAnchor {
    struct AnchorRecord {
        bytes32 sha256Hash;
        string docType;
        uint256 anchoredAt;
        address anchoredBy;
    }

    mapping(string => AnchorRecord) private records;

    event DocumentAnchored(string indexed docId, bytes32 sha256Hash, string docType, uint256 anchoredAt);

    function anchorHash(string calldata docId, bytes32 sha256Hash, string calldata docType) external {
        require(records[docId].anchoredAt == 0, "Document already anchored");
        records[docId] = AnchorRecord(sha256Hash, docType, block.timestamp, msg.sender);
        emit DocumentAnchored(docId, sha256Hash, docType, block.timestamp);
    }

    function verifyHash(string calldata docId, bytes32 sha256Hash)
        external
        view
        returns (bool isValid, uint256 anchoredAt)
    {
        AnchorRecord memory rec = records[docId];
        if (rec.anchoredAt == 0) return (false, 0);
        return (rec.sha256Hash == sha256Hash, rec.anchoredAt);
    }
}
```

---

## 2. Pemanggilan dari Python (`apps/bot/app/services/chain_client.py`)

Menggunakan pola resmi Context7 (`/apeworx/web3.py` — `web3 8.0.0` sudah terinstall di `apps/bot/.venv`):

```python
from web3 import Web3
from ..config import settings

w3 = Web3(Web3.HTTPProvider(settings.blockchain_rpc_url))


def anchor_document_hash(contract, sender_address: str, doc_id: str, sha256_hex: str, doc_type: str) -> str:
    # Transaksi tulis on-chain + tunggu konfirmasi blok
    tx_hash = contract.functions.anchorHash(
        doc_id,
        bytes.fromhex(sha256_hex),
        doc_type,
    ).transact({"from": sender_address})
    receipt = w3.eth.wait_for_transaction_receipt(tx_hash, timeout=60)
    return receipt["transactionHash"].hex()


def verify_document_hash(contract, doc_id: str, sha256_hex: str) -> dict:
    # Panggilan baca lokal (eth_call, gratis gas, instan < 0,1 detik)
    is_valid, anchored_at = contract.functions.verifyHash(
        doc_id,
        bytes.fromhex(sha256_hex),
    ).call()
    return {
        "doc_id": doc_id,
        "hash_verified": bool(is_valid),
        "anchored_timestamp": int(anchored_at),
    }
```

---

## 3. Simulator Sensor IoT Gudang (`blockchain/scripts/iot_simulator.py`)

Buat script Python kecil yang menghasilkan file JSON log penerimaan barang di `data/iot_logs/receiving_2026.json`:
```json
{
  "po_number": "PO/2026/08/0142",
  "received_timestamp": "2026-08-17T14:22:10+07:00",
  "warehouse_gate": "GATE-A-RFID",
  "measured_weight_kg": 1200.5,
  "qty_units": 50,
  "payload_sha256": "..."
}
```
Lalu `apps/bot/app/services/iot_verifier.py` mencocokkan `po_number`, memastikan `received_timestamp <= cutoff_date`, membandingkan kuantitas fisik vs PO, dan memverifikasi `payload_sha256` ke `AuditAnchor.sol` melalui endpoint `POST /api/v1/integrity/verify`.

## Checklist Selesai Fitur 5
- [ ] `AuditAnchor.sol` ter-deploy di node lokal (`http://127.0.0.1:8545`) dan alamat kontrak diisi ke `AUDIT_CONTRACT_ADDRESS` di `.env`.
- [ ] `iot_simulator.py` berhasil membuat log IoT dan mengunci hash-nya on-chain.
- [ ] Uji tamper test: ubah 1 karakter pada log/dokumen → `POST /api/v1/integrity/verify` mengembalikan `"hash_verified": false`.
