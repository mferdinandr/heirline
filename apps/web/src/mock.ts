import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { AddressInfo } from "node:net";
import { hexToBytes } from "@noble/hashes/utils.js";
import { Keypair, StrKey } from "@stellar/stellar-sdk";
import { buildCtxFromParts, type Ctx, type Parsed } from "@heirline/cli";
import { csprng } from "@heirline/core";
import { MockPoolAdapter } from "@heirline/pool-adapter";
import { Chain, createRelayer, type VaultState } from "@heirline/relayer";

/**
 * In-memory stand-in for the chain, the pool and the relayer, for demos and UI tests without funds.
 * Every screen shows "MOCK" while it runs. Nothing here touches a real network.
 */
export async function createMockBackend(home = mkdtempSync(join(tmpdir(), "heirline-web-mock-"))) {
  const states = new Map<string, VaultState>();
  let n = 0;
  let txs = 0;
  const pool = new MockPoolAdapter();
  const fakeChain = { passphrase: "mock", payerAddress: Keypair.random().publicKey(), readState: async (v: string) => states.get(v) } as unknown as Chain;
  const { server } = createRelayer({ chain: fakeChain, network: "mock" });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const relayerUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const nowSec = () => Math.floor(Date.now() / 1000);

  const submitter = {
    mode: "relayer" as const,
    async submit(req: { vault: string; method: string; params: Record<string, string | string[]> }) {
      const st = states.get(req.vault);
      if (!st) throw new Error("unknown vault");
      txs++;
      st.nonce += 1n;
      if (req.method === "check_in") st.last_seen = BigInt(req.params.signed_at as string);
      if (req.method === "set_heir") st.heir_commit = hexToBytes(req.params.heir_commit as string);
      return `MOCK-tx-${++n}`;
    },
    async createShard(q: { salt: string; ownerHash: string; heirCommit: string; period: number; grace: number }) {
      txs++;
      const shard = StrKey.encodeContract(Buffer.alloc(32, ++n));
      states.set(shard, { nonce: 0n, last_seen: BigInt(nowSec() - 60), period: BigInt(q.period), grace: BigInt(q.grace), owner_hash: hexToBytes(q.ownerHash), heir_commit: hexToBytes(q.heirCommit), guardian_commit: null, claim_opened_at: null });
      return { shard, hash: `MOCK-create-${n}` };
    },
  };
  const reader = { readState: async (v: string) => states.get(v)!, listShards: async () => [...states.keys()] };

  const makeCtx = (parsed: Parsed, env: Record<string, string | undefined>, capture: { onLine: (l: string) => void }): Ctx =>
    buildCtxFromParts({
      parsed, env, home, relayerUrl, submitter, reader, pool: () => pool, rng: csprng,
      sleep: (ms) => new Promise((r) => setTimeout(r, Math.min(ms, 300))), // fast, but visibly in steps
      networkName: "testnet", baseLabels: ["MOCK backend (no real chain, no real funds)"], out: { capture: true, onLine: capture.onLine },
    });
  return { home, relayerUrl, stats: () => ({ txs, poolWithdrawals: pool.withdrawals.length }), makeCtx, baseCtx: (env: Record<string, string | undefined>) => makeCtx({ positionals: [], flags: {} }, env, { onLine: () => undefined }), close: () => server.close() };
}
