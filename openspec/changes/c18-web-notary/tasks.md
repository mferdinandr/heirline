## 1. Verification

- [ ] 1.1 Implement package loader and commitment compare screen
- [ ] 1.2 Tests: match and mismatch

## 2. Valuation

- [ ] 2.1 Implement oracle reader with injectable sources and median logic
- [ ] 2.2 Tests: median, stale, outlier

## 3. Report

- [ ] 3.1 Implement report export
- [ ] 3.2 Unit test: no key inputs exist
- [ ] 3.3 Register `verify-web-notary`

## 4. Regression gate

- [ ] 4.1 Run `make verify-web-notary` and fix until green
- [ ] 4.2 Run `make verify` (all earlier capabilities) and confirm no earlier test changed or was skipped
- [ ] 4.3 Confirm no frozen surface changed (ABI snapshot, golden vectors, package schema version)
- [ ] 4.4 Update `docs/evidence.md` if this change produced on-chain results; then `openspec validate c18-web-notary --strict`
