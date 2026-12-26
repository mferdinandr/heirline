## 1. Splitting

- [x] 1.1 Implement denomination set and shard split with remainder
- [x] 1.2 Tests for 60/40, uneven, remainder

## 2. Deposit and schedule

- [x] 2.1 Implement deposit suggestion
- [x] 2.2 Implement jittered schedule generator with injectable RNG
- [x] 2.3 Tests: gap, seed reproducibility, same-window rule

## 3. Score

- [x] 3.1 Implement privacy score with explanations and low-pool warning
- [x] 3.2 Banned-wording test over all messages
- [x] 3.3 Register `verify-privacy-scheduling`

## 4. Regression gate

- [x] 4.1 Run `make verify-privacy-scheduling` and fix until green
- [x] 4.2 Run `make verify` (all earlier capabilities) and confirm no earlier test changed or was skipped
- [x] 4.3 Confirm no frozen surface changed (ABI snapshot, golden vectors, package schema version)
- [x] 4.4 Update `docs/evidence.md` if this change produced on-chain results; then `openspec validate c09-core-privacy-scheduling --strict`
