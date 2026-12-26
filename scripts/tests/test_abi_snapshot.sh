#!/usr/bin/env bash
# Proves the ABI check fails when an existing entry changes. Usage: test_abi_snapshot.sh <contract-dir> <wasm>
set -eu
cd "$(dirname "$0")/../.."
dir="$1"; wasm="$2"; tmp="$(mktemp -d)"; trap 'rm -rf "$tmp"' EXIT
node -e '
const fs=require("fs");const d=JSON.parse(fs.readFileSync(process.argv[1]+"/abi.snapshot.json","utf8"));
const f=d.find(e=>e.function_v0);f.function_v0.name=f.function_v0.name+"_x"; // pretend a frozen function had another name
fs.writeFileSync(process.argv[2]+"/abi.snapshot.json",JSON.stringify(d));' "$dir" "$tmp"
if node scripts/abi-check.mjs "$tmp" "$wasm" >/dev/null 2>&1; then echo "TEST FAIL: ABI check should reject a changed snapshot" >&2; exit 1; fi
echo "abi snapshot negative test passed"
