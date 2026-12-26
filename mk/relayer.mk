VERIFY_TARGETS += verify-relayer
.PHONY: verify-relayer
verify-relayer:
	@pnpm --silent --filter @heirline/relayer typecheck
	@pnpm --silent --filter @heirline/relayer exec vitest run
	@cargo test -p shard-vault --quiet check_in_submitted_a_day_late
