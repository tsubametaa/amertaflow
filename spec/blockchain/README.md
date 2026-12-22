# Indeks Spec Blockchain & IoT (`spec/blockchain/`)

Modul ini adalah **lapisan proteksi sekunder** untuk memperkuat keandalan bukti audit (SA 500 & SA 230): memastikan **log fisik gudang (IoT)** dan **dokumen bukti / Mini-PDF** tidak diam-diam diubah atau dimundurkan tanggalnya (*backdating*).

> **Prioritas Keamanan #1 (Anti-Kebocoran Data Klien):**
> Blockchain **tidak pernah** menyimpan isi PDF, nama vendor, NPWP, atau nominal rupiah. Data yang dicatat on-chain hanya `bytes32 docKey` (kode anonim / hash ter-salt), `bytes32 contentHash` (SHA-256), kode kategori dokumen, dan `timestamp`.

> **Referensi Terverifikasi Context7:**
> `Foundry` (`/websites/getfoundry_sh`) | `web3.py` (`/apeworx/web3.py`)

---

## 1. Struktur File Spec (`spec/blockchain/`)

| Urutan | File Spec | Target Implementasi | Isi Utama |
| :---: | :--- | :--- | :--- |
| **1** | **[01_SMART_CONTRACT_AUDIT_ANCHOR.md](01_SMART_CONTRACT_AUDIT_ANCHOR.md)** | `blockchain/` | `foundry.toml`, `AuditAnchor.sol` (custom errors, access control, batch anchor, anti-overwrite), `Deploy.s.sol`, unit test Forge, `anvil --state`, & CLI `cast`. |
| **2** | **[02_WEB3_CLIENT_DAN_FASTAPI.md](02_WEB3_CLIENT_DAN_FASTAPI.md)** | `apps/bot/app/services/chain_client.py` & `routers/integrity.py` | `web3.py v8` (`HTTPProvider`, `is_connected`, load ABI dari `out/`, `sign_transaction` + `send_raw_transaction`, exception handling lengkap) & kontrak endpoint FastAPI. |
| **3** | **[03_IOT_SIMULATOR_DAN_3WAY_MATCH.md](03_IOT_SIMULATOR_DAN_3WAY_MATCH.md)** | `blockchain/scripts/iot_simulator.py` & `apps/bot/app/services/iot_verifier.py` | Skema & canonical JSON hashing log IoT, generator skenario valid/fiktif/cut-off/tamper, algoritma 3-Way Match, dan matriks tamper test Bab 4 Skripsi. |

---

## 2. Target Struktur Folder Kode `blockchain/`

Rapi dan mengikuti konvensi default **Foundry** (`src/`, `script/`, `test/`, `out/`):

```text
blockchain/
├── foundry.toml                      # Konfigurasi compiler & folder Foundry
├── .gitignore                        # Abaikan out/, cache/, state.json, broadcast/
├── src/
│   └── AuditAnchor.sol               # Smart contract utama (immutable owner + allowlist anchor)
├── script/
│   └── Deploy.s.sol                  # Script deploy reproducible via forge script
├── test/
│   └── AuditAnchor.t.sol             # Unit test Solidity (happy path, revert, access control)
├── scripts/
│   └── iot_simulator.py              # Generator log sensor gudang + batch anchor ke Anvil
├── out/                              # [generated] ABI JSON dibaca oleh apps/bot
└── state.json                        # [generated] State lokal Anvil agar data tahan restart
```

> **Catatan Folder Lama:** Saat mulai mengimplementasikan Foundry, hapus placeholder `blockchain/contracts/.gitkeep` dan pindahkan kontrak ke `blockchain/src/` sesuai default `foundry.toml` (atau set `src = "contracts"` di `foundry.toml` bila ingin mempertahankan nama `contracts/`).

---

## 3. Alur End-to-End (IoT + Blockchain + FastAPI)

```text
[Sensor Gudang / iot_simulator.py]
   1. Canonical JSON -> SHA-256 (payload_sha256)
   2. Hash docId dengan salt -> bytes32 docKey
   3. Kirim anchorHash() / batchAnchorHashes() -> Anvil (AuditAnchor.sol)
   4. Simpan log lokal (data/iot_logs/receiving_2026.json)

[FastAPI apps/bot: POST /api/v1/integrity/verify]
   1. Cari log IoT berdasarkan po_number (iot_verifier.py)
   2. Cek qty/berat & tanggal terima <= cutoff_date (3-Way Match)
   3. Hitung ulang SHA-256 log / file bukti
   4. Panggil verifyHash(docKey, contentHash) via eth_call (gratis, < 0.1 detik)
   5. Kembalikan status: VERIFIED | TAMPERED | NOT_ANCHORED | MISSING_IOT_LOG | RPC_UNAVAILABLE
```

---

## 4. Variabel `.env` Root (`c:\project-uta\finance\.env`)

```env
BLOCKCHAIN_RPC_URL=http://127.0.0.1:8545
AUDIT_CONTRACT_ADDRESS=0x...
# HANYA untuk node lokal Anvil (jangan pernah pakai di testnet/mainnet publik)
BLOCKCHAIN_ANCHOR_PRIVATE_KEY=0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80
AUDIT_DOC_KEY_SALT=ganti-dengan-random-salt-lokal
```
