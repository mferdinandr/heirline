VERIFY_TARGETS += verify-heir-onboarding
.PHONY: verify-heir-onboarding
verify-heir-onboarding:
	@pnpm --silent --filter @heirline/core exec vitest run test/invite.test.ts
	@pnpm --silent --filter @heirline/relayer exec vitest run test/onboarding.test.ts test/onboarding.integration.test.ts
