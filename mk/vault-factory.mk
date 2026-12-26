VERIFY_TARGETS += verify-vault-factory
.PHONY: verify-vault-factory
verify-vault-factory:
	@stellar contract build >/dev/null 2>&1
	@cargo test -q -p vault-factory
	@node scripts/abi-check.mjs contracts/vault-factory target/wasm32v1-none/release/vault_factory.wasm 2>&1 | grep -v "Loading contract spec"
