VERIFY_TARGETS += verify-pool-adapter
.PHONY: verify-pool-adapter
verify-pool-adapter:
	@pnpm --silent --filter @heirline/pool-adapter typecheck
	@pnpm --silent --filter @heirline/pool-adapter exec vitest run
