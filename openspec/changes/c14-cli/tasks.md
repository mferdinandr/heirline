## 1. Scaffold

- [x] 1.1 Create `apps/cli` with command framework and `--json` output
- [x] 1.2 Implement encrypted local key store

## 2. Owner commands

- [x] 2.1 Implement `plan create` with estimate and confirm
- [x] 2.2 Implement `invite` and `fund`
- [x] 2.3 Implement `check-in` with jitter
- [x] 2.4 Implement `spend` and `inspect`

## 3. Heir commands

- [x] 3.1 Implement `claim open`, `claim finish`, `spend` with any fee payer

## 4. Tests

- [x] 4.1 Unit tests for output safety and labels
- [x] 4.2 E2E on testnet: create -> fund -> check-in -> claim
- [x] 4.3 Register `verify-cli`

## 5. Regression gate

- [x] 5.1 Run `make verify-cli` and fix until green
- [x] 5.2 Run `make verify` (all earlier capabilities) and confirm no earlier test changed or was skipped
- [x] 5.3 Confirm no frozen surface changed (ABI snapshot, golden vectors, package schema version)
- [x] 5.4 Update `docs/evidence.md` if this change produced on-chain results; then `openspec validate c14-cli --strict`
