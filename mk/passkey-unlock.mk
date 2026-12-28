VERIFY_TARGETS += verify-passkey-unlock
.PHONY: verify-passkey-unlock
verify-passkey-unlock:
	@$(MAKE) --no-print-directory ui-build
	@pnpm --silent --filter @heirline/web exec playwright test --project passkey
