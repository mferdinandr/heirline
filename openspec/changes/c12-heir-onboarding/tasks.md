## 1. Invite protocol

- [x] 1.1 Define invite token format and expiry; implement create/accept in `core`
- [x] 1.2 Implement encrypted response to owner with ML-KEM
- [x] 1.3 Tests: expiry, single use, only commitments

## 2. Relayer endpoints

- [x] 2.1 Add `/invite` endpoints (additive) storing opaque encrypted responses
- [x] 2.2 Implement shard creation from accepted commitments with jitter

## 3. Integration

- [x] 3.1 Testnet integration test: invite -> accept -> shards created
- [x] 3.2 Verify no heir identity or percentage appears in any on-chain data
- [x] 3.3 Register `verify-heir-onboarding`

## 4. Regression gate

- [x] 4.1 Run `make verify-heir-onboarding` and fix until green
- [x] 4.2 Run `make verify` (all earlier capabilities) and confirm no earlier test changed or was skipped
- [x] 4.3 Confirm no frozen surface changed (ABI snapshot, golden vectors, package schema version)
- [x] 4.4 Update `docs/evidence.md` if this change produced on-chain results; then `openspec validate c12-heir-onboarding --strict`
