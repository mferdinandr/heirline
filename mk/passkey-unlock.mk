VERIFY_TARGETS += verify-passkey-unlock
.PHONY: verify-passkey-unlock
verify-passkey-unlock:
	@pnpm --silent --filter @heirline/web exec playwright test --project passkey
