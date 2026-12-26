## 1. Onboarding

- [ ] 1.1 Invite acceptance screen with seed creation and verified backup
- [ ] 1.2 Own-shard discovery from package and scan

## 2. Claim

- [ ] 2.1 Eligibility and countdown screen
- [ ] 2.2 Open and finish claim via relayer or direct
- [ ] 2.3 Spend and set-own-heir screens

## 3. Quality

- [ ] 3.1 Isolation and copy-lint tests
- [ ] 3.2 Playwright tests for accept, claim, spend
- [ ] 3.3 Register `verify-web-heir`

## 4. Regression gate

- [ ] 4.1 Run `make verify-web-heir` and fix until green
- [ ] 4.2 Run `make verify` (all earlier capabilities) and confirm no earlier test changed or was skipped
- [ ] 4.3 Confirm no frozen surface changed (ABI snapshot, golden vectors, package schema version)
- [ ] 4.4 Update `docs/evidence.md` if this change produced on-chain results; then `openspec validate c17-web-heir --strict`
