## 1. Claim state machine

- [x] 1.1 Implement status computation and `open_claim` with hash-before-verify
- [x] 1.2 Implement cancellation hook in owner-auth path
- [x] 1.3 Implement `finish_claim` and takeover
- [x] 1.4 Implement `refresh`

## 2. Tests

- [x] 2.1 Contract tests for all scenarios
- [x] 2.2 Property tests for invariants 1, 2, 3, 5
- [x] 2.3 Re-run every c04 test unchanged

## 3. ABI and testnet

- [x] 3.1 Update ABI snapshot (additive only) and verify diff is additions
- [x] 3.2 Deploy test vault with short demo timers (label DEMO), run open, cancel, early finish rejected, open, finish
- [x] 3.3 Record contract ID and tx hashes in `docs/evidence.md`
- [x] 3.4 Register `verify-shard-vault-claim`

## 4. Regression gate

- [x] 4.1 Run `make verify-shard-vault-claim` and fix until green
- [x] 4.2 Run `make verify` (all earlier capabilities) and confirm no earlier test changed or was skipped
- [x] 4.3 Confirm no frozen surface changed (ABI snapshot, golden vectors, package schema version)
- [x] 4.4 Update `docs/evidence.md` if this change produced on-chain results; then `openspec validate c05-shard-vault-claim --strict`
