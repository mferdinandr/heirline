## 1. Service

- [ ] 1.1 Scaffold `services/relayer` (TypeScript) with config and key handling for fee payer only
- [ ] 1.2 Implement `/submit` with simulate and submit
- [ ] 1.3 Implement `/shard` calling the factory
- [ ] 1.4 Implement queue with jitter and persistence

## 2. Policy

- [ ] 2.1 Implement signature/time/nonce pre-checks
- [ ] 2.2 Implement rate limiting
- [ ] 2.3 Tests: unsigned, tampered, signed time, jitter

## 3. Integration

- [ ] 3.1 Testnet integration tests for check-in and zero-balance heir claim
- [ ] 3.2 Test relayer-down direct submission path
- [ ] 3.3 Register `verify-relayer`

## 4. Regression gate

- [ ] 4.1 Run `make verify-relayer` and fix until green
- [ ] 4.2 Run `make verify` (all earlier capabilities) and confirm no earlier test changed or was skipped
- [ ] 4.3 Confirm no frozen surface changed (ABI snapshot, golden vectors, package schema version)
- [ ] 4.4 Update `docs/evidence.md` if this change produced on-chain results; then `openspec validate c11-relayer --strict`
