## 1. Claim state machine

- [ ] 1.1 Implement status computation and `open_claim` with hash-before-verify
- [ ] 1.2 Implement cancellation hook in owner-auth path
- [ ] 1.3 Implement `finish_claim` and takeover
- [ ] 1.4 Implement `refresh`

## 2. Tests

- [ ] 2.1 Contract tests for all scenarios
- [ ] 2.2 Property tests for invariants 1, 2, 3, 5
- [ ] 2.3 Re-run every c04 test unchanged

## 3. ABI and testnet

- [ ] 3.1 Update ABI snapshot (additive only) and verify diff is additions
- [ ] 3.2 Deploy test vault with short demo timers (label DEMO), run open, cancel, early finish rejected, open, finish
- [ ] 3.3 Record contract ID and tx hashes in `docs/evidence.md`
- [ ] 3.4 Register `verify-shard-vault-claim`

## 4. Regression gate

- [ ] 4.1 Run `make verify-shard-vault-claim` and fix until green
- [ ] 4.2 Run `make verify` (all earlier capabilities) and confirm no earlier test changed or was skipped
- [ ] 4.3 Confirm no frozen surface changed (ABI snapshot, golden vectors, package schema version)
- [ ] 4.4 Update `docs/evidence.md` if this change produced on-chain results; then `openspec validate c05-shard-vault-claim --strict`
