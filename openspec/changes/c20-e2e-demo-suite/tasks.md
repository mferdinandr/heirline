## 1. Scenarios

- [ ] 1.1 Implement scenarios 1 to 3 (fund, trace, state privacy)
- [ ] 1.2 Implement scenarios 4 and 5 (cancel, early finish)
- [ ] 1.3 Implement scenarios 6 to 8 (no-account heir, isolation, ML-DSA spend)
- [ ] 1.4 Implement scenario 9 (notary)

## 2. Runner

- [ ] 2.1 Implement runner with per-scenario report and retries
- [ ] 2.2 Implement append-only evidence writer
- [ ] 2.3 Implement offline mode

## 3. Docs

- [ ] 3.1 Document `make demo` and `make demo-offline`
- [ ] 3.2 Register `verify-e2e-demo`

## 4. Regression gate

- [ ] 4.1 Run `make verify-e2e-demo` and fix until green
- [ ] 4.2 Run `make verify` (all earlier capabilities) and confirm no earlier test changed or was skipped
- [ ] 4.3 Confirm no frozen surface changed (ABI snapshot, golden vectors, package schema version)
- [ ] 4.4 Update `docs/evidence.md` if this change produced on-chain results; then `openspec validate c20-e2e-demo-suite --strict`
