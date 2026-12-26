VERIFY_TARGETS += verify-release-evidence
.PHONY: verify-release-evidence
verify-release-evidence:
	@pnpm --silent --filter @heirline/core exec vitest run test/claims-audit.test.ts
	@pnpm --silent --filter @heirline/core exec tsx bin/claims-audit.ts ../..
