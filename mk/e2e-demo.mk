VERIFY_TARGETS += verify-e2e-demo
.PHONY: verify-e2e-demo demo demo-offline
verify-e2e-demo:
	@pnpm --silent --filter @heirline/demo typecheck
	@pnpm --silent --filter @heirline/demo exec vitest run

# Nine scenarios on the local mock chain: no network, no keys.
demo-offline:
	@pnpm --silent --filter @heirline/demo exec tsx src/main.ts offline

# Nine scenarios on Stellar testnet (DEMO timers, real waits, about 5 minutes). Needs the stellar and spp CLIs and funded aliases, see apps/demo/README.md.
demo:
	@pnpm --silent --filter @heirline/demo exec tsx src/main.ts testnet
