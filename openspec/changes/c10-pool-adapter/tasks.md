## 1. Interface and mock

- [x] 1.1 Define `PoolAdapter` interface and types
- [x] 1.2 Implement labelled mock adapter with in-memory state
- [x] 1.3 Unit tests incl. banned-link rule and mock label

## 2. Real adapter

- [x] 2.1 Integrate SPP SDK deposit and balance
- [x] 2.2 Implement withdrawTo using the path from c02
- [x] 2.3 Implement bootnode scanning
- [x] 2.4 Integration tests (env-gated, run on testnet)

## 3. Evidence

- [x] 3.1 Run deposit then 3 withdrawals to c07 shards on testnet; record tx hashes
- [x] 3.2 Register `verify-pool-adapter` (unit always, integration when `RUN_TESTNET=1`)

## 4. Regression gate

- [x] 4.1 Run `make verify-pool-adapter` and fix until green
- [x] 4.2 Run `make verify` (all earlier capabilities) and confirm no earlier test changed or was skipped
- [x] 4.3 Confirm no frozen surface changed (ABI snapshot, golden vectors, package schema version)
- [x] 4.4 Update `docs/evidence.md` if this change produced on-chain results; then `openspec validate c10-pool-adapter --strict`
