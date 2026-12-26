VERIFY_TARGETS += verify-privacy-scheduling
.PHONY: verify-privacy-scheduling
verify-privacy-scheduling:
	@pnpm --silent --filter @heirline/core exec vitest run test/privacy.test.ts
