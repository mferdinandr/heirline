#!/usr/bin/env bash
# Checks local tools against the pins in toolchain.env. Exit 1 if any mismatch.
# Test overrides: DOCTOR_FAKE_<NAME>=<version|missing> for STELLAR, NODE, RUST, WASM.
set -u
cd "$(dirname "$0")/.."
# shellcheck disable=SC1091
. ./toolchain.env
bad=0
report() { # name found expected
  if [ "$2" = "$3" ]; then echo "ok   $1 $2"; else echo "FAIL $1: found '$2', expected '$3'" >&2; bad=1; fi
}
stellar_v="${DOCTOR_FAKE_STELLAR:-$(command -v stellar >/dev/null && stellar --version 2>/dev/null | head -1 | awk '{print $2}' || echo missing)}"
report stellar-cli "$stellar_v" "$STELLAR_CLI_VERSION"
rust_v="${DOCTOR_FAKE_RUST:-$(rustc --version 2>/dev/null | awk '{print $2}')}"
rust_v="${rust_v:-missing}"
if [ "$rust_v" != missing ] && [ "$(printf '%s\n%s\n' "$RUST_MIN" "$rust_v" | sort -V | head -1)" = "$RUST_MIN" ]; then
  echo "ok   rustc $rust_v (>= $RUST_MIN)"
else echo "FAIL rustc: found '$rust_v', expected >= $RUST_MIN" >&2; bad=1; fi
node_v="${DOCTOR_FAKE_NODE:-$(node -v 2>/dev/null | sed 's/^v//' || echo missing)}"
if [ "$node_v" != missing ] && [ "$(printf '%s\n%s\n' "$NODE_MIN" "$node_v" | sort -V | head -1)" = "$NODE_MIN" ]; then
  echo "ok   node $node_v (>= $NODE_MIN)"
else echo "FAIL node: found '$node_v', expected >= $NODE_MIN" >&2; bad=1; fi
wasm_v="${DOCTOR_FAKE_WASM:-$(rustup target list --installed 2>/dev/null | grep -qx "$WASM_TARGET" && echo "$WASM_TARGET" || echo missing)}"
report wasm-target "$wasm_v" "$WASM_TARGET"
# soroban-sdk and JS SDK must be exact pins wherever declared.
if grep -rhE '^soroban-sdk *=' --include=Cargo.toml . 2>/dev/null | grep -v "workspace = true" | grep -v "=$SOROBAN_SDK_VERSION" | grep -q .; then
  echo "FAIL soroban-sdk: a Cargo.toml does not pin =$SOROBAN_SDK_VERSION" >&2; bad=1; fi
if grep -rh '"@stellar/stellar-sdk"' --include=package.json --exclude-dir=node_modules . 2>/dev/null | grep -v "\"$STELLAR_JS_SDK_VERSION\"" | grep -q .; then
  echo "FAIL @stellar/stellar-sdk: a package.json does not pin $STELLAR_JS_SDK_VERSION" >&2; bad=1; fi
[ "$bad" -eq 0 ] && echo "doctor OK" || { echo "doctor: fix the items above (see toolchain.env)" >&2; exit 1; }
