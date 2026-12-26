VERIFY_TARGETS += verify-shard-vault-guardians
.PHONY: verify-shard-vault-guardians
verify-shard-vault-guardians:
	@cargo test -q -p shard-vault test_guardians
