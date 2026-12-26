## 1. Verification

- [x] 1.1 Implement package loader and commitment compare screen
- [x] 1.2 Tests: match and mismatch

## 2. Valuation

- [x] 2.1 Implement oracle reader with injectable sources and median logic
- [x] 2.2 Tests: median, stale, outlier

## 3. Report

- [x] 3.1 Implement report export
- [x] 3.2 Unit test: no key inputs exist
- [x] 3.3 Register `verify-web-notary`

## 4. Regression gate

- [x] 4.1 Run `make verify-web-notary` and fix until green
- [x] 4.2 Run `make verify` (all earlier capabilities) and confirm no earlier test changed or was skipped
- [x] 4.3 Confirm no frozen surface changed (ABI snapshot, golden vectors, package schema version)
- [x] 4.4 Update `docs/evidence.md` if this change produced on-chain results; then `openspec validate c18-web-notary --strict`
