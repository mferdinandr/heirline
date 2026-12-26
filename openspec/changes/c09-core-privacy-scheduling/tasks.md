## 1. Splitting

- [ ] 1.1 Implement denomination set and shard split with remainder
- [ ] 1.2 Tests for 60/40, uneven, remainder

## 2. Deposit and schedule

- [ ] 2.1 Implement deposit suggestion
- [ ] 2.2 Implement jittered schedule generator with injectable RNG
- [ ] 2.3 Tests: gap, seed reproducibility, same-window rule

## 3. Score

- [ ] 3.1 Implement privacy score with explanations and low-pool warning
- [ ] 3.2 Banned-wording test over all messages
- [ ] 3.3 Register `verify-privacy-scheduling`

## 4. Regression gate

- [ ] 4.1 Run `make verify-privacy-scheduling` and fix until green
- [ ] 4.2 Run `make verify` (all earlier capabilities) and confirm no earlier test changed or was skipped
- [ ] 4.3 Confirm no frozen surface changed (ABI snapshot, golden vectors, package schema version)
- [ ] 4.4 Update `docs/evidence.md` if this change produced on-chain results; then `openspec validate c09-core-privacy-scheduling --strict`
