# Not part of `make verify` (slow, spends testnet XLM, needs funded stellar aliases heirline-dev and heirline-relayer).
.PHONY: web-testnet
web-testnet:
	@$(MAKE) --no-print-directory ui-build
	@RUN_TESTNET=1 pnpm --silent --filter @heirline/web exec playwright test --project testnet
