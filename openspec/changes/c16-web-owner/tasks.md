## 1. Scaffold

- [ ] 1.1 Create `apps/web` with routing and shared client library
- [ ] 1.2 Implement local key store and 24-word backup screen

## 2. Screens

- [ ] 2.1 Plan wizard with estimate and confirmation
- [ ] 2.2 Invite heirs screen
- [ ] 2.3 Funding screen with progress
- [ ] 2.4 Dashboard with check-in and plan edits

## 3. Quality

- [ ] 3.1 Limitations panel and mode labels
- [ ] 3.2 Copy-lint unit test
- [ ] 3.3 Playwright tests for wizard, funding, check-in
- [ ] 3.4 Register `verify-web-owner`

## 4. Regression gate

- [ ] 4.1 Run `make verify-web-owner` and fix until green
- [ ] 4.2 Run `make verify` (all earlier capabilities) and confirm no earlier test changed or was skipped
- [ ] 4.3 Confirm no frozen surface changed (ABI snapshot, golden vectors, package schema version)
- [ ] 4.4 Update `docs/evidence.md` if this change produced on-chain results; then `openspec validate c16-web-owner --strict`
