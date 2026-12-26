VERIFY_TARGETS += verify-workspace-verify
.PHONY: verify-workspace-verify
verify-workspace-verify:
	@scripts/tests/test_workspace.sh
