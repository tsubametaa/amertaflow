# [BLOCKCHAIN & IoT] Verifikasi Fisik Gudang & Segel Integritas Hash SHA-256

> **Target Folder Kode:** `blockchain/` & `apps/bot` (`app/services/iot_verifier.py`, `app/services/chain_client.py`, `app/routers/integrity.py`)  
> **Referensi Terverifikasi Context7:**
> - **Foundry (`anvil` & `forge create`)** (`/websites/getfoundry_sh`)
> - **web3.py (`ContractFunction.call`, `transact`, `wait_for_transaction_receipt`)** (`/apeworx/web3.py`)

## Tujuan Modul Blockchain & IoT
Menyediakan **2 lapisan penguat bukti audit (SA 500)**:
1. **IoT Receiving Verifier**: 3-Way / 4-Way Match antara Buku Besar, dokumen pilihan auditor (*Invoice/PO/Faktur Pajak*), dan **log fisik kedatangan barang gudang IoT**.
2. **Blockchain Hash Anchoring**: proteksi **sekunder** anti-pengubahan dokumen/log menggunakan sidik jari **`SHA-256` + timestamp** di node EVM lokal (**Anvil** — ringan, ~50–150 MB RAM).

> **Aturan Privasi Wajib (Prioritas #1):**  
> **JANGAN PERNAH** menyimpan isi PDF, nama vendor, NPWP, atau nominal rupiah ke Blockchain! On-chain **hanya** menyimpan `docId` (kode anonim), `bytes32 sha256Hash`, dan `block.timestamp`.

---

## 1. Smart Contract Mini (`blockchain/contracts/AuditAnchor.sol`)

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

## 2. Jalankan Node Lokal & Deploy Contract (Foundry — Context7 `/websites/getfoundry_sh`)

1. **Terminal khusus Blockchain — nyalakan Anvil** *(default `http://127.0.0.1:8545`, otomatis menyediakan 10 akun test pre-funded)*:
   ```powershell
   anvil
   ```
2. **Deploy `AuditAnchor.sol` dengan `forge create --broadcast`**:
   ```powershell
   forge create blockchain/contracts/AuditAnchor.sol:AuditAnchor `
     --rpc-url http://127.0.0.1:8545 `
     --private-key 0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80 `
     --broadcast
   ```
   *(Peringatan resmi Foundry: private key default Anvil di atas **HANYA untuk dev lokal** — jangan pernah dipakai di jaringan publik!)*
3. Salin alamat `Deployed to: 0x...` ke **`AUDIT_CONTRACT_ADDRESS`** di root `.env`.

---

## 3. Integrasi Python (`apps/bot/app/services/chain_client.py` — Context7 `/apeworx/web3.py`)

`web3 8.0.0` sudah terinstall di `apps/bot/.venv`:

```python
from web3 import Web3
from ..config import settings

w3 = Web3(Web3.HTTPProvider(settings.blockchain_rpc_url))


def anchor_document_hash(contract, sender_address: str, doc_id: str, sha256_hex: str, doc_type: str) -> str:
    # Kirim transaksi tulis on-chain & tunggu konfirmasi blok (wait_for_transaction_receipt)
    tx_hash = contract.functions.anchorHash(
        doc_id,
        bytes.fromhex(sha256_hex),
        doc_type,
    ).transact({"from": sender_address})
    receipt = w3.eth.wait_for_transaction_receipt(tx_hash, timeout=60)
    return receipt["transactionHash"].hex()


def verify_document_hash(contract, doc_id: str, sha256_hex: str) -> dict:
    # Baca lokal via eth_call (gratis gas, instan < 0,1 detik)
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

## 4. Simulator Sensor IoT Gudang (`blockchain/scripts/iot_simulator.py`)

Buat script generator log penerimaan barang di `data/iot_logs/receiving_2026.json`:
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
Lalu `apps/bot/app/services/iot_verifier.py` mencocokkan `po_number`, `received_timestamp <= cutoff_date`, kuantitas fisik vs PO, dan memverifikasi `payload_sha256` ke `AuditAnchor.sol` via endpoint `POST /api/v1/integrity/verify`.

## Checklist Selesai Modul Blockchain & IoT
- [ ] `anvil` berjalan di `http://127.0.0.1:8545` dan `AuditAnchor.sol` ter-deploy via `forge create --broadcast`.
- [ ] `iot_simulator.py` membuat log IoT dan mengunci hash-nya on-chain.
- [ ] Uji tamper: ubah 1 karakter pada log/dokumen → `POST /api/v1/integrity/verify` mengembalikan `"hash_verified": false`.
