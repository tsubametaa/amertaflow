# Blockchain & IoT Layer

Lihat panduan lengkap & terperinci di [`spec/blockchain/README.md`](../spec/blockchain/README.md):
- [`spec/blockchain/01_SMART_CONTRACT_AUDIT_ANCHOR.md`](../spec/blockchain/01_SMART_CONTRACT_AUDIT_ANCHOR.md) - `foundry.toml`, `src/AuditAnchor.sol`, `test/AuditAnchor.t.sol`, `script/Deploy.s.sol`, & `anvil --state`
- [`spec/blockchain/02_WEB3_CLIENT_DAN_FASTAPI.md`](../spec/blockchain/02_WEB3_CLIENT_DAN_FASTAPI.md) - `web3.py` v8 client & integrasi FastAPI `apps/bot`
- [`spec/blockchain/03_IOT_SIMULATOR_DAN_3WAY_MATCH.md`](../spec/blockchain/03_IOT_SIMULATOR_DAN_3WAY_MATCH.md) - `scripts/iot_simulator.py` & 3-Way Match

Target struktur folder (konvensi default Foundry):
- `src/` - Smart contract `AuditAnchor.sol`
- `script/` - Script deploy `Deploy.s.sol`
- `test/` - Unit test Solidity `AuditAnchor.t.sol`
- `scripts/` - Simulator perangkat IoT gudang (`iot_simulator.py`)

> **Aturan Privasi:** Jangan pernah menyimpan isi PDF, nama vendor, NPWP, atau nominal rupiah on-chain. Hanya simpan `bytes32 docKey` (SHA-256 ter-salt), `bytes32 contentHash`, kategori, dan `timestamp`.
