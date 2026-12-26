## 1. Contract skeleton

- [x] 1.1 Create `contracts/shard-vault` crate; define storage keys, error enum, events
- [x] 1.2 Define full State struct including reserved claim/guardian fields

## 2. Authorization

- [x] 2.1 Implement owner hash check then ML-DSA verify helper
- [x] 2.2 Implement nonce and digest reconstruction matching `core`
- [x] 2.3 Tests: valid, wrong key, bad signature, replay, cross-vault

## 3. Actions

- [x] 3.1 Implement `__constructor`, state, check_in with time rules
- [x] 3.2 Implement spend with token client
- [x] 3.3 Implement set_heir, set_timing, rotate_owner
- [x] 3.4 Tests for each action and error

## 4. Vectors and ABI

- [x] 4.1 Test that golden vectors from c03 verify on-chain logic
- [x] 4.2 Generate `abi.snapshot.json` and CI diff check
- [x] 4.3 Add fuzz/property test: nonce monotonic, last_seen monotonic (invariants 4 and 6)
- [x] 4.4 Register `verify-shard-vault-core`

## 5. Testnet deploy

- [ ] 5.1 Deploy to testnet with script, record contract ID in `docs/evidence.md`
- [ ] 5.2 Run a real check_in and spend on testnet and record tx hashes

## 6. Regression gate

- [ ] 6.1 Run `make verify-shard-vault-core` and fix until green
- [ ] 6.2 Run `make verify` (all earlier capabilities) and confirm no earlier test changed or was skipped
- [ ] 6.3 Confirm no frozen surface changed (ABI snapshot, golden vectors, package schema version)
- [ ] 6.4 Update `docs/evidence.md` if this change produced on-chain results; then `openspec validate c04-shard-vault-core --strict`
