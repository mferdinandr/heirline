## 1. Core

- [ ] 1.1 Scaffold `services/keeper` and notifier interface with console and webhook
- [ ] 1.2 Implement due-time computation and dedup
- [ ] 1.3 Implement claim-state watcher

## 2. Refresh

- [ ] 2.1 Implement TTL check and `refresh` submission via relayer
- [ ] 2.2 Test that only `refresh` is invoked

## 3. Tests

- [ ] 3.1 Unit tests with fake clock
- [ ] 3.2 Integration test on testnet with demo timers (labelled DEMO)
- [ ] 3.3 Register `verify-keeper`

## 4. Regression gate

- [ ] 4.1 Run `make verify-keeper` and fix until green
- [ ] 4.2 Run `make verify` (all earlier capabilities) and confirm no earlier test changed or was skipped
- [ ] 4.3 Confirm no frozen surface changed (ABI snapshot, golden vectors, package schema version)
- [ ] 4.4 Update `docs/evidence.md` if this change produced on-chain results; then `openspec validate c13-keeper --strict`
