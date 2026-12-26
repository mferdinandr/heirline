VERIFY_TARGETS += verify-cli
.PHONY: verify-cli
verify-cli:
	@pnpm --silent --filter @heirline/cli typecheck
	@pnpm --silent --filter @heirline/cli exec vitest run
