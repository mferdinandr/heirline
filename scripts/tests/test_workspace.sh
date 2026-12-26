#!/usr/bin/env bash
# Tests for the workspace-verify capability. Exit non-zero on first failed expectation.
set -u
cd "$(dirname "$0")/../.."
tmp="$(mktemp -d)"; trap 'rm -rf "$tmp"' EXIT
fail() { echo "TEST FAIL: $1" >&2; exit 1; }

# Cumulative verification: all pass -> 0
printf 'verify-ok:\n\t@true\nlist-verify:\n\t@echo verify-ok\n' > "$tmp/ok.mk"
MAKEFILE="$tmp/ok.mk" scripts/verify.sh >/dev/null 2>&1 || fail "all-pass should exit 0"

# One failing check -> non-zero and names it, and still runs the others
printf 'verify-good:\n\t@true\nverify-bad:\n\t@false\n' > "$tmp/bad.mk"
out="$(MAKEFILE="$tmp/bad.mk" scripts/verify.sh verify-bad verify-good 2>&1)" && fail "failing target should exit non-zero"
echo "$out" | grep -q "verify FAILED: bad" || fail "failing capability not named"
echo "$out" | grep -q "PASS verify-good" || fail "later targets must still run after a failure"

# Toolchain pinning: wrong version is reported with found and expected
out="$(DOCTOR_FAKE_STELLAR=29.0.0 scripts/doctor.sh 2>&1)" && fail "doctor should fail on wrong stellar version"
echo "$out" | grep -q "stellar-cli: found '29.0.0', expected '30.0.1'" || fail "doctor message missing tool/found/expected"
DOCTOR_FAKE_STELLAR=30.0.1 DOCTOR_FAKE_RUST=1.96.1 \
  DOCTOR_FAKE_NODE=22.12.0 DOCTOR_FAKE_WASM=wasm32v1-none scripts/doctor.sh >/dev/null 2>&1 || fail "doctor should pass with pinned versions"

# Secrets excluded
printf 'S%s\n' "$(printf 'A%.0s' $(seq 1 55))" > "$tmp/leak.txt"  # built at runtime so this file stays clean
scripts/secret-scan.sh "$tmp/leak.txt" >/dev/null 2>&1 && fail "secret seed must be detected"
echo ok > "$tmp/fine.txt"; scripts/secret-scan.sh "$tmp/fine.txt" >/dev/null 2>&1 || fail "clean file must pass"
touch "$tmp/.env"; scripts/secret-scan.sh "$tmp/.env" >/dev/null 2>&1 && fail ".env must be rejected"
scripts/secret-scan.sh >/dev/null 2>&1 || fail "repository itself must be free of secrets"

# Network config: valid JSON with both networks, no secrets
node -e 'const c=require("./config/networks.json");if(!c.testnet||!c.mainnet)process.exit(1)' || fail "config/networks.json invalid"
echo "workspace-verify tests passed"
