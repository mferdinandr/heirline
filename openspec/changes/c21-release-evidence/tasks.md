## 1. Mainnet

Open on purpose: the owner chose to skip the mainnet cycle for now (needs real funds). README says "Not done yet". Do these when a funded mainnet account exists.

- [ ] 1.1 Deploy factory and create one shard on mainnet
- [ ] 1.2 Run fund, check-in, short-timer claim and takeover or spend with small value
- [ ] 1.3 Record contract IDs and tx hashes in `docs/evidence.md`

## 2. Docs

- [x] 2.1 Write README with status table, limitations, How to run, evidence
- [x] 2.2 Finalize AGENTS.md; add LICENSE and credits

## 3. Audit

- [x] 3.1 Write claims-audit script and README structure test
- [x] 3.2 Fresh-clone dry run following only the README
- [x] 3.3 Register `verify-release-evidence`

## 4. Regression gate

- [x] 4.1 Run `make verify-release-evidence` and fix until green
- [x] 4.2 Run `make verify` (all earlier capabilities) and confirm no earlier test changed or was skipped
- [x] 4.3 Confirm no frozen surface changed (ABI snapshot, golden vectors, package schema version)
- [x] 4.4 Update `docs/evidence.md` if this change produced on-chain results; then `openspec validate c21-release-evidence --strict`
