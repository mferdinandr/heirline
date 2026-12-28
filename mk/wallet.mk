# Builds the optional Privy wallet panel (React) into apps/web/public/wallet-bundle.js. Not needed for any test or demo.
.PHONY: wallet-build
wallet-build:
	@pnpm --silent --filter @heirline/wallet build
