## 1. Schema

- [x] 1.1 Define package types and JSON canonical form with `version: 1`
- [x] 1.2 Implement per-heir view derivation
- [x] 1.3 Tests: version, view isolation, no percentages

## 2. Encryption

- [x] 2.1 Implement ML-KEM-768 + AES-256-GCM seal/open
- [x] 2.2 Known-answer and round-trip tests, wrong recipient, tamper

## 3. Verification

- [x] 3.1 Implement commitment recompute and compare against a state reader interface
- [x] 3.2 Tests: match and mismatch
- [x] 3.3 Add frozen canonical-form snapshot (`packages/core/test/__snapshots__/plan.test.ts.snap`)
- [x] 3.4 Register `verify-plan-package`

## 4. Regression gate

- [x] 4.1 Run `make verify-plan-package` and fix until green
- [x] 4.2 Run `make verify` (all earlier capabilities) and confirm no earlier test changed or was skipped
- [x] 4.3 Confirm no frozen surface changed (ABI snapshot, golden vectors, package schema version)
- [x] 4.4 Update `docs/evidence.md` if this change produced on-chain results; then `openspec validate c08-core-plan-package --strict`
