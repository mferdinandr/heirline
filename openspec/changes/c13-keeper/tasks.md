## 1. Core

- [x] 1.1 Scaffold `services/keeper` and notifier interface with console and webhook
- [x] 1.2 Implement due-time computation and dedup
- [x] 1.3 Implement claim-state watcher

## 2. Refresh

- [x] 2.1 Implement TTL check and `refresh` submission via relayer
- [x] 2.2 Test that only `refresh` is invoked

## 3. Tests

- [x] 3.1 Unit tests with fake clock
- [x] 3.2 Integration test on testnet with demo timers (labelled DEMO)
- [x] 3.3 Register `verify-keeper`

## 4. Regression gate

- [x] 4.1 Run `make verify-keeper` and fix until green
- [x] 4.2 Run `make verify` (all earlier capabilities) and confirm no earlier test changed or was skipped
- [x] 4.3 Confirm no frozen surface changed (ABI snapshot, golden vectors, package schema version)
- [x] 4.4 Update `docs/evidence.md` if this change produced on-chain results; then `openspec validate c13-keeper --strict`
