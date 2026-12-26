## 1. Implementation

- [ ] 1.1 Feature-detect PRF and wrap the key store key
- [ ] 1.2 Settings toggle with experimental label

## 2. Tests

- [ ] 2.1 Playwright virtual authenticator tests
- [ ] 2.2 Test fallback paths unchanged
- [ ] 2.3 Document tested devices; register `verify-passkey-unlock`

## 3. Regression gate

- [ ] 3.1 Run `make verify-passkey-unlock` and fix until green
- [ ] 3.2 Run `make verify` (all earlier capabilities) and confirm no earlier test changed or was skipped
- [ ] 3.3 Confirm no frozen surface changed (ABI snapshot, golden vectors, package schema version)
- [ ] 3.4 Update `docs/evidence.md` if this change produced on-chain results; then `openspec validate c19-passkey-unlock --strict`
