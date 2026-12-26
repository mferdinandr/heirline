## 1. Contract

- [ ] 1.1 Create `contracts/vault-factory` crate and wire WASM hash at construction
- [ ] 1.2 Implement `create_shard` with salted deployment and init
- [ ] 1.3 Emit `shard_created` event

## 2. Tests

- [ ] 2.1 Contract tests for all scenarios
- [ ] 2.2 Test: factory-created shard passes the c04/c05 contract suite via a shared harness
- [ ] 2.3 Test: no token balance can be stored in the factory

## 3. Testnet

- [ ] 3.1 Deploy factory and create 3 shards; record contract IDs/tx hashes in `docs/evidence.md`
- [ ] 3.2 Register `verify-vault-factory`

## 4. Regression gate

- [ ] 4.1 Run `make verify-vault-factory` and fix until green
- [ ] 4.2 Run `make verify` (all earlier capabilities) and confirm no earlier test changed or was skipped
- [ ] 4.3 Confirm no frozen surface changed (ABI snapshot, golden vectors, package schema version)
- [ ] 4.4 Update `docs/evidence.md` if this change produced on-chain results; then `openspec validate c07-vault-factory --strict`
