VERIFY_TARGETS += verify-web-notary
.PHONY: verify-web-notary
verify-web-notary:
	@$(MAKE) --no-print-directory ui-build
	@pnpm --silent --filter @heirline/core exec vitest run test/valuation.test.ts
	@pnpm --silent --filter @heirline/web exec vitest run test/notary.test.ts
	@pnpm --silent --filter @heirline/web exec playwright test --project notary
