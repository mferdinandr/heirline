import { bytesToHex, hexToBytes } from "@noble/hashes/utils.js";
import { heirCommit } from "../commit.js";
import type { ShardEntry } from "./schema.js";

/** Reads heir_commit of a shard from chain state (null when the shard does not exist). */
export interface StateReader {
  heirCommit(shardAddress: string): Promise<Uint8Array | null>;
}

export interface ShardCheck {
  index: number;
  address: string;
  ok: boolean;
  reason?: "missing-on-chain" | "package-inconsistent" | "commitment-differs";
}

/**
 * For each shard: recompute the commitment when the heir public key is present (otherwise use the
 * package's commitment), and compare it with the chain. Reports exactly which shard differs.
 */
export async function verifyShards(shards: ShardEntry[], reader: StateReader): Promise<ShardCheck[]> {
  const out: ShardCheck[] = [];
  for (const s of shards) {
    const onChain = await reader.heirCommit(s.address);
    if (!onChain) { out.push({ index: s.index, address: s.address, ok: false, reason: "missing-on-chain" }); continue; }
    let expected = s.commitmentHex;
    if (s.heirPublicKeyHex) {
      expected = bytesToHex(heirCommit(hexToBytes(s.heirPublicKeyHex), hexToBytes(s.saltHex)));
      if (expected !== s.commitmentHex) { out.push({ index: s.index, address: s.address, ok: false, reason: "package-inconsistent" }); continue; }
    }
    const ok = expected === bytesToHex(onChain);
    out.push({ index: s.index, address: s.address, ok, ...(ok ? {} : { reason: "commitment-differs" as const }) });
  }
  return out;
}
