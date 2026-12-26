#!/usr/bin/env bash
set -eu
cd "$(dirname "$0")/../.."
scripts/check-spikes.sh >/dev/null || { echo "TEST FAIL: committed spikes must pass" >&2; exit 1; }
tmp="$(mktemp -d)"; trap 'rm -rf "$tmp"' EXIT
cp docs/spikes/*.md "$tmp"/
sed -i.bak 's/^\*\*Verdict:.*$/no verdict here/' "$tmp/01-pool-withdraw-to-contract.md"
if scripts/check-spikes.sh "$tmp" >/dev/null 2>&1; then echo "TEST FAIL: missing verdict must fail" >&2; exit 1; fi
echo "spike check tests passed"
