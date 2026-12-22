# [BLOCKCHAIN 01] Smart Contract `AuditAnchor.sol` & Setup Foundry

> **Target Folder:** `blockchain/`
> **Referensi Terverifikasi Context7:** Foundry (`/websites/getfoundry_sh`)

## 1. Prasyarat & `foundry.toml`

Install Foundry (`forge`, `cast`, `anvil`) lalu cek versi dengan `forge --version`. Buat `blockchain/foundry.toml`:

```toml
[profile.default]
src = "src"
out = "out"
libs = ["lib"]
solc_version = "0.8.28"
```

Install `forge-std` (untuk `Script.sol` & `Test.sol`):
```powershell
cd blockchain
forge install foundry-rs/forge-std --no-commit
```

Tambahkan ke `blockchain/.gitignore` agar artefak & key lokal tidak ikut ter-commit:
```gitignore
out/
cache/
broadcast/
state.json
```

---

## 2. Smart Contract `blockchain/src/AuditAnchor.sol`

Perbaikan utama dibanding draft awal:
- **Custom Errors** (hemat gas & mudah ditangkap di test maupun `web3.py`).
- **Access Control** (`owner` + `authorizedAnchors`): mencegah alamat asing menyisipkan hash palsu.
- **Anti-Overwrite (`AlreadyAnchored`)**: sekali dikunci, hash tidak bisa diganti.
- **Privacy by Design**: `docKey` berupa `bytes32` (hasil SHA-256 ter-salt dari ID dokumen), bukan string nomor invoice mentah.
- **Batch Anchor (`batchAnchorHashes`)**: menghemat transaksi saat mengunci puluhan log sekaligus.

```solidity
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

contract AuditAnchor {
    enum DocCategory {
        IotReceiving,
        SourceBundle,
        MiniPdfKka,
        GlSnapshot
    }

    struct AnchorRecord {
        bytes32 contentHash;
        DocCategory category;
        uint64 anchoredAt;
        address anchoredBy;
    }

    address public immutable owner;
    mapping(address => bool) public authorizedAnchors;
    mapping(bytes32 => AnchorRecord) private records;

    error Unauthorized();
    error InvalidHash();
    error AlreadyAnchored(bytes32 docKey);
    error LengthMismatch();

    event AnchorAuthorized(address indexed account, bool allowed);
    event DocumentAnchored(
        bytes32 indexed docKey,
        bytes32 contentHash,
        DocCategory category,
        uint64 anchoredAt,
        address indexed anchoredBy
    );

    modifier onlyOwner() {
        if (msg.sender != owner) revert Unauthorized();
        _;
    }

    modifier onlyAuthorized() {
        if (msg.sender != owner && !authorizedAnchors[msg.sender]) revert Unauthorized();
        _;
    }

    constructor() {
        owner = msg.sender;
    }

    function setAnchorAuthorization(address account, bool allowed) external onlyOwner {
        authorizedAnchors[account] = allowed;
        emit AnchorAuthorized(account, allowed);
    }

    function anchorHash(bytes32 docKey, bytes32 contentHash, DocCategory category) external onlyAuthorized {
        _storeAnchor(docKey, contentHash, category);
    }

    function batchAnchorHashes(
        bytes32[] calldata docKeys,
        bytes32[] calldata contentHashes,
        DocCategory[] calldata categories
    ) external onlyAuthorized {
        uint256 len = docKeys.length;
        if (len != contentHashes.length || len != categories.length) revert LengthMismatch();
        for (uint256 i = 0; i < len; ++i) {
            _storeAnchor(docKeys[i], contentHashes[i], categories[i]);
        }
    }

    function verifyHash(bytes32 docKey, bytes32 contentHash)
        external
        view
        returns (bool isValid, uint64 anchoredAt, DocCategory category)
    {
        AnchorRecord memory rec = records[docKey];
        if (rec.anchoredAt == 0) return (false, 0, DocCategory.IotReceiving);
        return (rec.contentHash == contentHash, rec.anchoredAt, rec.category);
    }

    function getAnchor(bytes32 docKey) external view returns (AnchorRecord memory) {
        return records[docKey];
    }

    function _storeAnchor(bytes32 docKey, bytes32 contentHash, DocCategory category) private {
        if (docKey == bytes32(0) || contentHash == bytes32(0)) revert InvalidHash();
        if (records[docKey].anchoredAt != 0) revert AlreadyAnchored(docKey);

        uint64 ts = uint64(block.timestamp);
        records[docKey] = AnchorRecord(contentHash, category, ts, msg.sender);
        emit DocumentAnchored(docKey, contentHash, category, ts, msg.sender);
    }
}
```

---

## 3. Unit Test Foundry (`blockchain/test/AuditAnchor.t.sol`)

Gunakan pola `vm.prank` & `vm.expectRevert` (Context7 `/websites/getfoundry_sh`):

```solidity
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Test} from "forge-std/Test.sol";
import {AuditAnchor} from "../src/AuditAnchor.sol";

contract AuditAnchorTest is Test {
    AuditAnchor private anchor;
    address private attacker = address(0xBEEF);
    bytes32 private docKey = keccak256("SMP-2026-001");
    bytes32 private docHash = sha256("original-payload");

    function setUp() public {
        anchor = new AuditAnchor();
    }

    function test_AnchorAndVerifyValid() public {
        anchor.anchorHash(docKey, docHash, AuditAnchor.DocCategory.IotReceiving);
        (bool ok, uint64 ts, AuditAnchor.DocCategory cat) = anchor.verifyHash(docKey, docHash);
        assertTrue(ok);
        assertGt(ts, 0);
        assertEq(uint8(cat), uint8(AuditAnchor.DocCategory.IotReceiving));
    }

    function test_VerifyDetectsTamperedHash() public {
        anchor.anchorHash(docKey, docHash, AuditAnchor.DocCategory.SourceBundle);
        (bool ok,,) = anchor.verifyHash(docKey, sha256("tampered-payload"));
        assertFalse(ok);
    }

    function test_RevertWhen_AlreadyAnchored() public {
        anchor.anchorHash(docKey, docHash, AuditAnchor.DocCategory.IotReceiving);
        vm.expectRevert(abi.encodeWithSelector(AuditAnchor.AlreadyAnchored.selector, docKey));
        anchor.anchorHash(docKey, docHash, AuditAnchor.DocCategory.IotReceiving);
    }

    function test_RevertWhen_UnauthorizedCaller() public {
        vm.prank(attacker);
        vm.expectRevert(AuditAnchor.Unauthorized.selector);
        anchor.anchorHash(docKey, docHash, AuditAnchor.DocCategory.IotReceiving);
    }
}
```

Jalankan test & build ABI:
```powershell
cd blockchain
forge test -vv
forge build
```
Output ABI JSON otomatis terbentuk di `blockchain/out/AuditAnchor.sol/AuditAnchor.json` (dibaca langsung oleh `apps/bot/app/services/chain_client.py`).

---

## 4. Deploy Script (`blockchain/script/Deploy.s.sol`) & Anvil Persisten

```solidity
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Script, console} from "forge-std/Script.sol";
import {AuditAnchor} from "../src/AuditAnchor.sol";

contract DeployScript is Script {
    function run() external {
        address deployer = vm.rememberKey(vm.envUint("PRIVATE_KEY"));
        vm.startBroadcast(deployer);
        AuditAnchor contractInstance = new AuditAnchor();
        console.log("AuditAnchor deployed at:", address(contractInstance));
        vm.stopBroadcast();
    }
}
```

1. **Nyalakan Anvil dengan state persisten** (data tidak hilang saat laptop restart / demo sidang):
   ```powershell
   anvil --state blockchain/state.json
   ```
2. **Deploy kontrak** (gunakan private key default Anvil **hanya untuk lokal**):
   ```powershell
   cd blockchain
   $env:PRIVATE_KEY = "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80"
   forge script script/Deploy.s.sol --broadcast --rpc-url http://127.0.0.1:8545
   ```
   *(Alternatif cepat tanpa script: `forge create src/AuditAnchor.sol:AuditAnchor --rpc-url http://127.0.0.1:8545 --private-key $env:PRIVATE_KEY --broadcast`.)*
3. **Salin alamat hasil deploy** ke `AUDIT_CONTRACT_ADDRESS` di root `.env`.
4. **Cek cepat via `cast`** (Context7 `/websites/getfoundry_sh`):
   ```powershell
   cast call $env:AUDIT_CONTRACT_ADDRESS "owner()(address)" --rpc-url http://127.0.0.1:8545
   cast call $env:AUDIT_CONTRACT_ADDRESS "verifyHash(bytes32,bytes32)(bool,uint64,uint8)" $DOC_KEY $DOC_HASH --rpc-url http://127.0.0.1:8545
   ```
