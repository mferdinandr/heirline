import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex } from "@noble/hashes/utils.js";
import { heirCommit } from "./commit.js";
import { deriveHeirSalt } from "./invite/index.js";
import { deriveKeypair } from "./keys.js";

/** What the chain says about one shard (from `state()`). */
export interface ShardView {
  address: string;
  owner_hash: Uint8Array;
  heir_commit: Uint8Array;
}

export const DEFAULT_SCAN_KEYS = 64;

export interface HeirMatch {
  address: string;
  heirIndex: number;
  takenOver: boolean;
}

/** Shards whose owner hash equals the hash of owner key #0..max of this seed. Used to recover an owner's shard list. */
export function matchOwnerShards(views: ShardView[], ownerSeed: Uint8Array, maxKeys = DEFAULT_SCAN_KEYS): { address: string; ownerIndex: number }[] {
  const byHash = new Map<string, number>();
  for (let i = 0; i < maxKeys; i++) byHash.set(bytesToHex(sha256(deriveKeypair(ownerSeed, "owner", i).publicKey)), i);
  return views.flatMap((v) => {
    const i = byHash.get(bytesToHex(v.owner_hash));
    return i === undefined ? [] : [{ address: v.address, ownerIndex: i }];
  });
}

/**
 * Shards that belong to this heir seed: either the commitment still matches key #i (claimable), or the owner hash is already the
 * hash of heir key #i (control was taken over). Other heirs' shards never match because their keys differ.
 */
export function matchHeirShards(views: ShardView[], heirSeed: Uint8Array, maxKeys = DEFAULT_SCAN_KEYS): HeirMatch[] {
  const commits = new Map<string, number>();
  const hashes = new Map<string, number>();
  for (let i = 0; i < maxKeys; i++) {
    const pk = deriveKeypair(heirSeed, "heir", i).publicKey;
    commits.set(bytesToHex(heirCommit(pk, deriveHeirSalt(heirSeed, i))), i);
    hashes.set(bytesToHex(sha256(pk)), i);
  }
  return views.flatMap((v): HeirMatch[] => {
    const c = commits.get(bytesToHex(v.heir_commit));
    if (c !== undefined) return [{ address: v.address, heirIndex: c, takenOver: false }];
    const h = hashes.get(bytesToHex(v.owner_hash));
    return h === undefined ? [] : [{ address: v.address, heirIndex: h, takenOver: true }];
  });
}
