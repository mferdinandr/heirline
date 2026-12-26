## 1. Service

- [x] 1.1 Scaffold `services/relayer` (TypeScript) with config and key handling for fee payer only
- [x] 1.2 Implement `/submit` with simulate and submit
- [x] 1.3 Implement `/shard` calling the factory
- [x] 1.4 Implement queue with jitter and persistence

## 2. Policy

- [x] 2.1 Implement signature/time/nonce pre-checks
- [x] 2.2 Implement rate limiting
- [x] 2.3 Tests: unsigned, tampered, signed time, jitter

## 3. Integration

- [x] 3.1 Testnet integration tests for check-in and zero-balance heir claim
- [x] 3.2 Test relayer-down direct submission path
- [x] 3.3 Register `verify-relayer`

## 4. Regression gate

- [x] 4.1 Run `make verify-relayer` and fix until green
- [x] 4.2 Run `make verify` (all earlier capabilities) and confirm no earlier test changed or was skipped
- [x] 4.3 Confirm no frozen surface changed (ABI snapshot, golden vectors, package schema version)
- [x] 4.4 Update `docs/evidence.md` if this change produced on-chain results; then `openspec validate c11-relayer --strict`
