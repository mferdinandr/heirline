# Builds the React app (apps/ui) that the local web program serves. Every web check needs it first.
.PHONY: ui-build
ui-build:
	@pnpm --silent --filter @heirline/ui build >/dev/null 2>&1 || pnpm --filter @heirline/ui build
