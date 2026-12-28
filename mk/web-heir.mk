VERIFY_TARGETS += verify-web-heir
.PHONY: verify-web-heir
verify-web-heir:
	@$(MAKE) --no-print-directory ui-build
	@pnpm --silent --filter @heirline/cli exec vitest run test/changes.test.ts
	@pnpm --silent --filter @heirline/web exec vitest run test/heir.test.ts
	@pnpm --silent --filter @heirline/web exec playwright test --project heir
