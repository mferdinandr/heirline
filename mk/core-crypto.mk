VERIFY_TARGETS += verify-core-crypto
.PHONY: verify-core-crypto
verify-core-crypto:
	@pnpm --silent --filter @heirline/core typecheck && pnpm --silent --filter @heirline/core test
