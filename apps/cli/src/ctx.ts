import { join } from "node:path";
import { sha256 } from "@noble/hashes/sha2.js";
import { deriveKeypair, type Rng, type Role } from "@heirline/core";
import type { PoolAdapter } from "@heirline/pool-adapter";
import type { SubmitRequest, VaultState } from "@heirline/relayer";
import { CliError } from "./args.js";
import { loadSeed } from "./keystore.js";
import type { Out } from "./out.js";

/** Sends signed actions and creates shards. Either through a relayer or directly with the caller's own fee payer. */
export interface Submitter {
  mode: "relayer" | "direct";
  submit(req: SubmitRequest): Promise<string>;
  createShard(p: { salt: string; ownerHash: string; heirCommit: string; period: number; grace: number }): Promise<{ shard: string; hash: string }>;
}

export interface Reader {
  readState(vault: string): Promise<VaultState>;
  /** Shard addresses announced by the factory (events, limited retention). */
  listShards(factory: string, lookbackLedgers?: number): Promise<string[]>;
  /** Native token balance (stroops) of a contract address. Optional: used only to show an heir what they control. */
  balanceOf?(address: string): Promise<bigint>;
}

export interface Ctx {
  home: string;
  out: Out;
  env: Record<string, string | undefined>;
  now(): number; // unix seconds
  rng: Rng;
  sleep(ms: number): Promise<void>;
  networkPassphrase: string;
  networkName: string;
  relayerUrl?: string;
  submitter: Submitter;
  reader: Reader;
  /** Created lazily so commands that never touch the pool do not need it. */
  pool(): PoolAdapter;
  fetch: typeof fetch;
  factory?: string;
  /** Token contract used by `spend` from the web pages (native XLM on testnet). */
  nativeToken?: string;
}

export const planPath = (c: Ctx) => join(c.home, "plan.json");
export const keyPath = (c: Ctx, role: "owner" | "heir") => join(c.home, `${role}.key`);

export function passphrase(c: Ctx): string {
  const p = c.env.HEIRLINE_PASSPHRASE;
  if (!p) throw new CliError("set HEIRLINE_PASSPHRASE (the passphrase that protects your key file)");
  return p;
}

/** Load the encrypted seed and register it with the output guard so it can never be printed by accident. */
export function loadRoleSeed(c: Ctx, role: "owner" | "heir"): Uint8Array {
  const seed = loadSeed(keyPath(c, role), passphrase(c));
  c.out.guard(seed);
  return seed;
}

/** Derive a keypair and guard its secret key. */
export function keypair(c: Ctx, seed: Uint8Array, role: Role, index: number) {
  const k = deriveKeypair(seed, role, index);
  c.out.guard(k.secretKey);
  return k;
}

export const ownerHashHex = (publicKey: Uint8Array) => Buffer.from(sha256(publicKey)).toString("hex");
