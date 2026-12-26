# Heirline cumulative verification gate.
#
# HOW TO REGISTER A CAPABILITY (every change does this once):
#   1. Create mk/<capability>.mk containing:
#        VERIFY_TARGETS += verify-<capability>
#        .PHONY: verify-<capability>
#        verify-<capability>:
#        	<commands that test only that capability; exit non-zero on failure>
#   2. Never remove or edit another capability's .mk file to make your change pass.
# `make verify` runs every registered target, keeps going after a failure, and names each failing capability.

VERIFY_TARGETS :=
-include mk/*.mk

.PHONY: doctor verify list-verify
doctor:
	@scripts/doctor.sh

list-verify:
	@echo $(VERIFY_TARGETS)

verify:
	@scripts/verify.sh
