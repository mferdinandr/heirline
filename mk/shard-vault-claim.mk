VERIFY_TARGETS += verify-shard-vault-claim
.PHONY: verify-shard-vault-claim
verify-shard-vault-claim:
	@cargo test -q -p shard-vault test_claim
