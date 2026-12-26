VERIFY_TARGETS += verify-plan-package
.PHONY: verify-plan-package
verify-plan-package:
	@pnpm --silent --filter @heirline/core exec vitest run test/plan.test.ts
