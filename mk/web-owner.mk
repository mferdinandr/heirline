VERIFY_TARGETS += verify-web-owner
.PHONY: verify-web-owner
verify-web-owner:
	@pnpm --silent --filter @heirline/core exec vitest run test/copy-lint.test.ts
	@pnpm --silent --filter @heirline/web typecheck
	@pnpm --silent --filter @heirline/web exec vitest run
	@pnpm --silent --filter @heirline/web exec playwright test
