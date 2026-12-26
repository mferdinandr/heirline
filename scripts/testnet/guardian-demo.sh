#!/usr/bin/env bash
# c06 testnet demo with SHORT DEMO TIMERS (period 60s, grace 40s): guardians (2-of-3) delay a claim by 60s.
# Uses the public golden seed: TESTNET DEMO ONLY.
set -euo pipefail
cd "$(dirname "$0")/../.."
SRC="${STELLAR_SOURCE:-heirline-dev}"; NET=testnet
WASM=target/wasm32v1-none/release/shard_vault.wasm
PERIOD=60; GRACE=40; DELAY=60
OWNER_HASH=$(node -p 'require("./testdata/vectors.json").ownerPublicKeySha256')
HEIR_COMMIT=$(node -p 'require("./testdata/vectors.json").heirCommitHex')
SALT=$(node -p 'require("./testdata/vectors.json").saltHex')
sign() { (cd packages/core && ./node_modules/.bin/tsx scripts/sign.ts "$@"); }
field() { node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const v=JSON.parse(s)[process.argv[1]];console.log(typeof v==="object"?JSON.stringify(v):v)})' "$1"; }
inv() { stellar contract invoke --id "$V" --source "$SRC" --network $NET "$@" 2>&1; }
nonce() { stellar contract invoke --id "$V" --source "$SRC" --network $NET --send=no -- state 2>/dev/null | node -p 'JSON.parse(require("fs").readFileSync(0,"utf8")).nonce'; }
tx() { grep -o 'https://stellar.expert/explorer/testnet/tx/[0-9a-f]*' | head -1 || true; }

echo "[DEMO timers] period=${PERIOD}s grace=${GRACE}s delay=${DELAY}s"
V=$(stellar contract deploy --wasm $WASM --source "$SRC" --network $NET -- --owner_hash "$OWNER_HASH" --heir_commit "$HEIR_COMMIT" --period $PERIOD --grace $GRACE 2>&1 | tail -1)
echo "vault: $V"
echo "-- set guardians (2-of-3)"
GC=$(sign guardian_commit | field commit)
J=$(sign set_guardians "$V" "$(nonce)" "$GC")
OUT=$(inv -- set_guardians --pk "$(echo "$J" | field pk)" --sig "$(echo "$J" | field sig)" --guardian_commit "$GC"); echo "$OUT" | tx
sleep $((PERIOD + 5))
echo "-- heir opens claim"
J=$(sign open_claim "$V" "$(nonce)")
OUT=$(inv -- open_claim --pk "$(echo "$J" | field pk)" --salt "$SALT" --sig "$(echo "$J" | field sig)"); echo "$OUT" | tx
echo "-- guardians delay the claim by ${DELAY}s (2 of 3 sign)"
G=$(sign delay_claim "$V" "$(nonce)" $DELAY)
OUT=$(inv -- delay_claim --guardian_pks "$(echo "$G" | field guardian_pks)" --threshold 2 --salt "$(echo "$G" | field salt)" --signer_idx "$(echo "$G" | field signer_idx)" --sigs "$(echo "$G" | field sigs)" --delay $DELAY); echo "$OUT" | tx
sleep $((GRACE + 5))
echo "-- finish after original grace but before the delay ends must be rejected"
J=$(sign finish_claim "$V" "$(nonce)")
OUT=$(inv -- finish_claim --pk "$(echo "$J" | field pk)" --sig "$(echo "$J" | field sig)" || true)
echo "$OUT" | grep -q "Error(Contract, #7)" && echo "rejected: GraceNotOver (#7)" || { echo "FAIL: finish not rejected during delay: $OUT"; exit 1; }
sleep $((DELAY))
echo "-- finish after the delay"
J=$(sign finish_claim "$V" "$(nonce)")
OUT=$(inv -- finish_claim --pk "$(echo "$J" | field pk)" --sig "$(echo "$J" | field sig)"); echo "$OUT" | tx
inv --send=no -- state | tail -1 | node -p 'JSON.parse(require("fs").readFileSync(0,"utf8")).owner_hash'
echo "heir key hash: $(node -p 'require("./testdata/vectors.json").heirPublicKeySha256')"
