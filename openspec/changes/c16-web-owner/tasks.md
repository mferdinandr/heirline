## 1. Scaffold

- [x] 1.1 Create `apps/web` with routing and shared client library
- [x] 1.2 Implement local key store and 24-word backup screen

## 2. Screens

- [x] 2.1 Plan wizard with estimate and confirmation
- [x] 2.2 Invite heirs screen
- [x] 2.3 Funding screen with progress
- [x] 2.4 Dashboard with check-in and plan edits

## 3. Quality

- [x] 3.1 Limitations panel and mode labels
- [x] 3.2 Copy-lint unit test
- [x] 3.3 Playwright tests for wizard, funding, check-in
- [x] 3.4 Register `verify-web-owner`

## 4. Regression gate

- [x] 4.1 Run `make verify-web-owner` and fix until green
- [x] 4.2 Run `make verify` (all earlier capabilities) and confirm no earlier test changed or was skipped
- [x] 4.3 Confirm no frozen surface changed (ABI snapshot, golden vectors, package schema version)
- [x] 4.4 Update `docs/evidence.md` if this change produced on-chain results; then `openspec validate c16-web-owner --strict`
