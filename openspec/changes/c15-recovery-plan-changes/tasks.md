## 1. Plan edits

- [ ] 1.1 Implement `heir change` and `split change`
- [ ] 1.2 Implement `shards add` reusing funding flow
- [ ] 1.3 Tests: heir replaced, old heir blocked, split changed, add shards

## 2. Recovery

- [ ] 2.1 Implement `recover` for owner and heir from 24 words
- [ ] 2.2 Implement `scan` over factory events with commitment matching
- [ ] 2.3 Tests: recover control, recover claim, scan isolation

## 3. Warnings

- [ ] 3.1 Implement link warning for direct withdrawal
- [ ] 3.2 Register `verify-recovery-changes`

## 4. Regression gate

- [ ] 4.1 Run `make verify-recovery-changes` and fix until green
- [ ] 4.2 Run `make verify` (all earlier capabilities) and confirm no earlier test changed or was skipped
- [ ] 4.3 Confirm no frozen surface changed (ABI snapshot, golden vectors, package schema version)
- [ ] 4.4 Update `docs/evidence.md` if this change produced on-chain results; then `openspec validate c15-recovery-plan-changes --strict`
