#!/usr/bin/env bash
# c07 testnet demo: upload shard wasm, deploy VaultFactory, create 3 shards (DEMO key = public golden seed).
set -euo pipefail
cd "$(dirname "$0")/../.."
SRC="${STELLAR_SOURCE:-heirline-dev}"; NET=testnet
OWNER_HASH=$(node -p 'require("./testdata/vectors.json").ownerPublicKeySha256')
HEIR_COMMIT=$(node -p 'require("./testdata/vectors.json").heirCommitHex')
HASH=$(stellar contract upload --wasm target/wasm32v1-none/release/shard_vault.wasm --source "$SRC" --network $NET 2>&1 | tail -1)
echo "shard wasm hash: $HASH"
OUT=$(stellar contract deploy --wasm target/wasm32v1-none/release/vault_factory.wasm --source "$SRC" --network $NET -- --shard_wasm_hash "$HASH" 2>&1)
echo "$OUT" | grep -o 'https://stellar.expert/explorer/testnet/tx/[0-9a-f]*' | head -1 || true
F=$(echo "$OUT" | tail -1); echo "factory: $F"
for i in 1 2 3; do
  SALT=$(printf '%064x' "$(( $(date +%s) * 10 + i ))")
  OUT=$(stellar contract invoke --id "$F" --source "$SRC" --network $NET -- create_shard --salt "$SALT" --owner_hash "$OWNER_HASH" --heir_commit "$HEIR_COMMIT" --period 3600 --grace 600 2>&1)
  echo "$OUT" | grep -o 'https://stellar.expert/explorer/testnet/tx/[0-9a-f]*' | head -1 || true
  echo "shard $i: $(echo "$OUT" | grep -o '"C[A-Z0-9]\{55\}"' | head -1)"
done
