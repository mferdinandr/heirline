#!/usr/bin/env bash
# c05 testnet demo with SHORT DEMO TIMERS (period 60s, grace 40s). Uses the public golden seed: TESTNET DEMO ONLY.
# Needs: stellar CLI, funded identity (default alias heirline-dev), built wasm. Prints tx links; append them to docs/evidence.md.
set -euo pipefail
cd "$(dirname "$0")/../.."
SRC="${STELLAR_SOURCE:-heirline-dev}"; NET=testnet
WASM=target/wasm32v1-none/release/shard_vault.wasm
PERIOD=60; GRACE=40
OWNER_HASH=$(node -p 'require("./testdata/vectors.json").ownerPublicKeySha256')
HEIR_COMMIT=$(node -p 'require("./testdata/vectors.json").heirCommitHex')
SALT=$(node -p 'require("./testdata/vectors.json").saltHex')
sign() { (cd packages/core && ./node_modules/.bin/tsx scripts/sign.ts "$@"); }
field() { node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>console.log(JSON.parse(s)[process.argv[1]]))' "$1"; }
inv() { stellar contract invoke --id "$V" --source "$SRC" --network $NET "$@" 2>&1; }
nonce() { stellar contract invoke --id "$V" --source "$SRC" --network $NET --send=no -- state 2>/dev/null | node -p 'JSON.parse(require("fs").readFileSync(0,"utf8")).nonce'; }
tx() { grep -o 'https://stellar.expert/explorer/testnet/tx/[0-9a-f]*' | head -1; }

echo "[DEMO timers] period=${PERIOD}s grace=${GRACE}s"
V=$(stellar contract deploy --wasm $WASM --source "$SRC" --network $NET -- --owner_hash "$OWNER_HASH" --heir_commit "$HEIR_COMMIT" --period $PERIOD --grace $GRACE 2>&1 | tail -1)
echo "vault: $V"

open_claim() { J=$(sign open_claim "$V" "$(nonce)"); inv -- open_claim --pk "$(echo "$J" | field pk)" --salt "$SALT" --sig "$(echo "$J" | field sig)"; }
finish_claim() { J=$(sign finish_claim "$V" "$(nonce)"); inv -- finish_claim --pk "$(echo "$J" | field pk)" --sig "$(echo "$J" | field sig)"; }

echo "-- 1. claim before period must be rejected"
OUT=$(open_claim || true); echo "$OUT" | grep -q "Error(Contract, #5)" && echo "rejected: NotYetClaimable (#5)" || { echo "FAIL: early claim not rejected: $OUT"; exit 1; }
sleep $((PERIOD + 5))
echo "-- 2. claim opens after period"
OUT=$(open_claim); echo "$OUT" | tx || true
echo "-- 3. owner check-in cancels the claim"
AT=$(( $(date +%s) - 3 )); J=$(sign check_in "$V" "$(nonce)" $AT)
OUT=$(inv -- check_in --pk "$(echo "$J" | field pk)" --sig "$(echo "$J" | field sig)" --signed_at $AT); echo "$OUT" | tx
inv --send=no -- status | tail -1 | grep -q Active || { echo "FAIL: claim not cancelled"; exit 1; }
echo "status after owner check-in: Active"
sleep $((PERIOD + 5))
echo "-- 4. reopen, early finish rejected, finish after grace"
OUT=$(open_claim); echo "$OUT" | tx || true
OUT=$(finish_claim || true); echo "$OUT" | grep -q "Error(Contract, #7)" && echo "rejected: GraceNotOver (#7)" || { echo "FAIL: early finish not rejected: $OUT"; exit 1; }
sleep $((GRACE + 5))
OUT=$(finish_claim); echo "$OUT" | tx
echo "owner_hash after takeover (expect heir key hash):"
inv --send=no -- state | tail -1 | node -p 'JSON.parse(require("fs").readFileSync(0,"utf8")).owner_hash'
echo "heir key hash: $(node -p 'require("./testdata/vectors.json").heirPublicKeySha256')"
