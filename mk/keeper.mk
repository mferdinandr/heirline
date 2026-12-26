VERIFY_TARGETS += verify-keeper
.PHONY: verify-keeper
verify-keeper:
	@pnpm --silent --filter @heirline/keeper typecheck
	@pnpm --silent --filter @heirline/keeper exec vitest run
