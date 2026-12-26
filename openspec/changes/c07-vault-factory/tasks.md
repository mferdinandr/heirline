## 1. Contract

- [x] 1.1 Create `contracts/vault-factory` crate and wire WASM hash at construction
- [x] 1.2 Implement `create_shard` with salted deployment and init
- [x] 1.3 Emit `shard_created` event

## 2. Tests

- [x] 2.1 Contract tests for all scenarios
- [x] 2.2 Test: factory-created shard passes the c04/c05 contract suite via a shared harness
- [x] 2.3 Test: no token balance can be stored in the factory

## 3. Testnet

- [x] 3.1 Deploy factory and create 3 shards; record contract IDs/tx hashes in `docs/evidence.md`
- [x] 3.2 Register `verify-vault-factory`

## 4. Regression gate

- [x] 4.1 Run `make verify-vault-factory` and fix until green
- [x] 4.2 Run `make verify` (all earlier capabilities) and confirm no earlier test changed or was skipped
- [x] 4.3 Confirm no frozen surface changed (ABI snapshot, golden vectors, package schema version)
- [x] 4.4 Update `docs/evidence.md` if this change produced on-chain results; then `openspec validate c07-vault-factory --strict`
