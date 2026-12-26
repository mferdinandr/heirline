import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { StrKey } from "@stellar/stellar-sdk";
import { sha256 } from "@noble/hashes/sha2.js";
import { seededRng } from "@heirline/core";
import { MockPoolAdapter, type PoolAdapter } from "@heirline/pool-adapter";
import type { SubmitRequest, VaultState } from "@heirline/relayer";
import { parseArgs } from "../src/args.js";
import type { Ctx, Reader, Submitter } from "../src/ctx.js";
import { Out } from "../src/out.js";
import { run } from "../src/run.js";

export const PASS = "Test SDF Network ; September 2015";
export const NOW = 1_900_000_000;
export const tmpHome = () => mkdtempSync(join(tmpdir(), "heirline-cli-"));

export function fakeSubmitter(mode: "relayer" | "direct" = "relayer") {
  const sent: SubmitRequest[] = [];
  const created: { ownerHash: string; heirCommit: string }[] = [];
  const s: Submitter = {
    mode,
    async submit(req) {
      sent.push(req);
      return `tx${sent.length}`;
    },
    async createShard(q) {
      created.push(q);
      return { shard: StrKey.encodeContract(Buffer.alloc(32, created.length)), hash: `ctx${created.length}` };
    },
  };
  return { s, sent, created };
}

export function fakeReader(over: Partial<VaultState> = {}): Reader {
  return { listShards: async () => [], readState: async () => ({ nonce: 0n, last_seen: BigInt(NOW - 100_000), owner_hash: new Uint8Array(32), heir_commit: new Uint8Array(32), guardian_commit: null, ...over }) };
}

export interface Harness {
  ctx: Ctx;
  lines: string[];
  sent: SubmitRequest[];
  created: { ownerHash: string; heirCommit: string }[];
  pool: PoolAdapter;
}

export function harness(o: { home?: string; flags?: string[]; mode?: "relayer" | "direct"; relayerUrl?: string; reader?: Reader; fetch?: typeof fetch; pool?: PoolAdapter; labels?: string[]; env?: Record<string, string> } = {}): Harness {
  const lines: string[] = [];
  const { s, sent, created } = fakeSubmitter(o.mode ?? "relayer");
  const pool = o.pool ?? new MockPoolAdapter();
  const parsed = parseArgs(o.flags ?? []);
  const out = new Out({ json: parsed.flags.json === true, verbose: parsed.flags.verbose === true, labels: o.labels ?? ["testnet"], write: (t) => void lines.push(t) });
  const ctx: Ctx = {
    home: o.home ?? tmpHome(), out, env: { HEIRLINE_PASSPHRASE: "correct horse battery", ...o.env }, now: () => NOW, rng: seededRng(7), sleep: async () => undefined,
    networkPassphrase: PASS, networkName: "testnet", relayerUrl: o.relayerUrl, submitter: s, reader: o.reader ?? fakeReader(), pool: () => pool, fetch: o.fetch ?? fetch,
  };
  return { ctx, lines, sent, created, pool };
}

export const exec = (h: Harness, ...argv: string[]) => run(h.ctx, parseArgs(argv));
export const hashHex = (b: Uint8Array) => Buffer.from(sha256(b)).toString("hex");
