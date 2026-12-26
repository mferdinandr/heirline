VERIFY_TARGETS += verify-shard-vault-core
.PHONY: verify-shard-vault-core
verify-shard-vault-core:
	@cargo test -q -p shard-vault
	@stellar contract build --package shard-vault >/dev/null 2>&1
	@node scripts/abi-check.mjs contracts/shard-vault target/wasm32v1-none/release/shard_vault.wasm 2>&1 | grep -v "Loading contract spec"
	@scripts/tests/test_abi_snapshot.sh contracts/shard-vault target/wasm32v1-none/release/shard_vault.wasm 2>&1 | grep -v "Loading contract spec"
