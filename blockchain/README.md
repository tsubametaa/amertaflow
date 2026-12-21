# Blockchain & IoT Layer

Folder ini menampung:
- `contracts/` — Smart contract Solidity mini (mis. `AuditAnchor.sol`) dengan fungsi `anchorHash(docId, sha256Hash, docType)` dan `verifyHash(docId, sha256Hash)`.
- `scripts/` — Simulator perangkat IoT gudang (`iot_simulator.py`) untuk menghasilkan log penerimaan barang + langsung mengunci hash SHA-256 ke testnet lokal (Anvil/Hardhat).

> **Aturan Privasi:** Jangan pernah menyimpan data keuangan mentah atau foto invoice on-chain — hanya simpan hash SHA-256 dan timestamp.
