## 1. Pool spikes

- [ ] 1.1 Spike 1: withdraw from SPP testnet pool to a Soroban contract address; record result
- [ ] 1.2 Spike 2: submit a withdrawal through a service account instead of the depositor; record result

## 2. Cost and storage spikes

- [ ] 2.1 Spike 3: deploy a minimal vault-like contract on testnet and record fees
- [ ] 2.2 Spike 5: let an instance expire or simulate archival, then restore and call; record result

## 3. Crypto spikes

- [ ] 3.1 Spike 4: pick ML-DSA library (JS and Rust candidates), generate key, sign, verify on-chain
- [ ] 3.2 Record key/signature sizes and instruction cost

## 4. Privacy and wrap-up

- [ ] 4.1 Spike 6: create 3 shards via the intended flow and attempt to link them by timing/amount; record
- [ ] 4.2 Write `scripts/check-spikes.sh` and register `verify-feasibility-evidence`
- [ ] 4.3 Update AGENTS.md untested-assumption list with results

## 5. Regression gate

- [ ] 5.1 Run `make verify-feasibility-evidence` and fix until green
- [ ] 5.2 Run `make verify` (all earlier capabilities) and confirm no earlier test changed or was skipped
- [ ] 5.3 Confirm no frozen surface changed (ABI snapshot, golden vectors, package schema version)
- [ ] 5.4 Update `docs/evidence.md` if this change produced on-chain results; then `openspec validate c02-spike-feasibility --strict`
