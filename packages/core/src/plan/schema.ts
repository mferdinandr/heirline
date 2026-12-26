import { bytesToHex } from "@noble/hashes/utils.js";
import { heirCommit } from "../commit.js";

export const PLAN_VERSION = 1 as const;

/** One shard as the plan describes it. `commitmentHex` is what the chain must hold as heir_commit. */
export interface ShardEntry {
  index: number; // shard index used for key derivation
  address: string; // C... shard contract
  saltHex: string;
  commitmentHex: string;
  heirPublicKeyHex?: string; // optional: lets a verifier recompute the commitment
}

/** Owner's full plan. Never leaves the owner except as a derived per-heir view. */
export interface PlanV1 {
  version: typeof PLAN_VERSION;
  network: string; // passphrase
  heirs: { id: string; shards: ShardEntry[] }[];
}

/** What one heir receives: only their own shards. No amounts, no percentages, no other heirs. */
export interface HeirPackageV1 {
  version: typeof PLAN_VERSION;
  network: string;
  heirId: string;
  shards: ShardEntry[];
}

export class UnsupportedVersion extends Error {
  constructor(v: unknown) {
    super(`unsupported plan package version: ${String(v)}`);
  }
}

export function assertVersion(x: { version?: unknown }): void {
  if (x.version !== PLAN_VERSION) throw new UnsupportedVersion(x.version);
}

/** Per-heir view, derived (not stored). */
export function heirView(plan: PlanV1, heirId: string): HeirPackageV1 {
  assertVersion(plan);
  const h = plan.heirs.find((x) => x.id === heirId);
  if (!h) throw new Error(`unknown heir: ${heirId}`);
  return { version: PLAN_VERSION, network: plan.network, heirId, shards: h.shards.map((s) => ({ ...s })) };
}

/** Canonical JSON: keys sorted, no whitespace. Stable for hashing and fixtures. */
export function canonicalJson(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(canonicalJson).join(",")}]`;
  if (v && typeof v === "object") {
    const o = v as Record<string, unknown>;
    return `{${Object.keys(o).sort().filter((k) => o[k] !== undefined).map((k) => `${JSON.stringify(k)}:${canonicalJson(o[k])}`).join(",")}}`;
  }
  return JSON.stringify(v);
}

export function parsePackage(json: string): HeirPackageV1 {
  const x = JSON.parse(json);
  assertVersion(x);
  return x as HeirPackageV1;
}

/** Build a shard entry from key material. */
export function makeShardEntry(index: number, address: string, heirPublicKey: Uint8Array, salt: Uint8Array, includeKey = false): ShardEntry {
  return {
    index,
    address,
    saltHex: bytesToHex(salt),
    commitmentHex: bytesToHex(heirCommit(heirPublicKey, salt)),
    ...(includeKey ? { heirPublicKeyHex: bytesToHex(heirPublicKey) } : {}),
  };
}
