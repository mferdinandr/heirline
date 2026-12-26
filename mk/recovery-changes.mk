VERIFY_TARGETS += verify-recovery-changes
.PHONY: verify-recovery-changes
verify-recovery-changes:
	@pnpm --silent --filter @heirline/core exec vitest run test/scan.test.ts test/invite.test.ts
	@pnpm --silent --filter @heirline/cli exec vitest run test/changes.test.ts test/changes.e2e.test.ts
