VERIFY_TARGETS += verify-feasibility-evidence
.PHONY: verify-feasibility-evidence
verify-feasibility-evidence:
	@scripts/check-spikes.sh
	@scripts/tests/test_spikes.sh
