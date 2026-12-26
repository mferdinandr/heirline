## 1. Interface and mock

- [ ] 1.1 Define `PoolAdapter` interface and types
- [ ] 1.2 Implement labelled mock adapter with in-memory state
- [ ] 1.3 Unit tests incl. banned-link rule and mock label

## 2. Real adapter

- [ ] 2.1 Integrate SPP SDK deposit and balance
- [ ] 2.2 Implement withdrawTo using the path from c02
- [ ] 2.3 Implement bootnode scanning
- [ ] 2.4 Integration tests (env-gated, run on testnet)

## 3. Evidence

- [ ] 3.1 Run deposit then 3 withdrawals to c07 shards on testnet; record tx hashes
- [ ] 3.2 Register `verify-pool-adapter` (unit always, integration when `RUN_TESTNET=1`)

## 4. Regression gate

- [ ] 4.1 Run `make verify-pool-adapter` and fix until green
- [ ] 4.2 Run `make verify` (all earlier capabilities) and confirm no earlier test changed or was skipped
- [ ] 4.3 Confirm no frozen surface changed (ABI snapshot, golden vectors, package schema version)
- [ ] 4.4 Update `docs/evidence.md` if this change produced on-chain results; then `openspec validate c10-pool-adapter --strict`
