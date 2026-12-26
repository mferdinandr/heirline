## 1. Implementation

- [x] 1.1 Add guardian commit storage use and `set_guardians`
- [x] 1.2 Implement threshold verification with dedup and hash-before-verify
- [x] 1.3 Implement `delay_claim` and cap

## 2. Tests

- [x] 2.1 Contract tests for all scenarios
- [x] 2.2 Property test: invariant 5 extended to delay_claim
- [x] 2.3 Re-run c04 and c05 tests

## 3. ABI and testnet

- [x] 3.1 Update ABI snapshot (additive)
- [x] 3.2 Testnet: claim delayed once then finished after extended grace; record tx hashes
- [x] 3.3 Register `verify-shard-vault-guardians`

## 4. Regression gate

- [x] 4.1 Run `make verify-shard-vault-guardians` and fix until green
- [x] 4.2 Run `make verify` (all earlier capabilities) and confirm no earlier test changed or was skipped
- [x] 4.3 Confirm no frozen surface changed (ABI snapshot, golden vectors, package schema version)
- [x] 4.4 Update `docs/evidence.md` if this change produced on-chain results; then `openspec validate c06-shard-vault-guardians --strict`
