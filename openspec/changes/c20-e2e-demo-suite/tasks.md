## 1. Scenarios

- [x] 1.1 Implement scenarios 1 to 3 (fund, trace, state privacy)
- [x] 1.2 Implement scenarios 4 and 5 (cancel, early finish)
- [x] 1.3 Implement scenarios 6 to 8 (no-account heir, isolation, ML-DSA spend)
- [x] 1.4 Implement scenario 9 (notary)

## 2. Runner

- [x] 2.1 Implement runner with per-scenario report and retries
- [x] 2.2 Implement append-only evidence writer
- [x] 2.3 Implement offline mode

## 3. Docs

- [x] 3.1 Document `make demo` and `make demo-offline`
- [x] 3.2 Register `verify-e2e-demo`

## 4. Regression gate

- [x] 4.1 Run `make verify-e2e-demo` and fix until green
- [x] 4.2 Run `make verify` (all earlier capabilities) and confirm no earlier test changed or was skipped
- [x] 4.3 Confirm no frozen surface changed (ABI snapshot, golden vectors, package schema version)
- [x] 4.4 Update `docs/evidence.md` if this change produced on-chain results; then `openspec validate c20-e2e-demo-suite --strict`
