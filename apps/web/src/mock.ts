import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { AddressInfo } from "node:net";
import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex, hexToBytes } from "@noble/hashes/utils.js";
import { Keypair, StrKey } from "@stellar/stellar-sdk";
import { buildCtxFromParts, type Ctx, type Parsed } from "@heirline/cli";
import { csprng, heirCommit, type PriceFeed } from "@heirline/core";
import { MockPoolAdapter } from "@heirline/pool-adapter";
import { Chain, createRelayer, type VaultState } from "@heirline/relayer";

/** A syntactically valid contract address that stands in for the native token in demos. */
const NATIVE = StrKey.encodeContract(Buffer.alloc(32, 200));
const eq = (a: Uint8Array, b: Uint8Array) => bytesToHex(a) === bytesToHex(b);
const fail = (n: number): never => {
  throw new Error(`simulation failed: HostError: Error(Contract, #${n})`); // same wording as the real chain errors
};

/**
 * In-memory stand-in for the chain, the pool and the relayer, for demos and UI tests without funds.
 * It follows the ShardVault rules (period, grace, commitments, owner key) closely enough to drive every screen,
 * but it is NOT the contract: signatures are not verified here. Every screen shows "MOCK" while it runs.
 */
export async function createMockBackend(home = mkdtempSync(join(tmpdir(), "heirline-web-mock-"))) {
  const states = new Map<string, VaultState>();
  const claimant = new Map<string, Uint8Array>();
  const balances = new Map<string, bigint>();
  let n = 0;
  let txs = 0;
  let offset = 0;
  const nowSec = () => Math.floor(Date.now() / 1000) + offset;
  const credit = (addr: string, amount: bigint) => balances.set(addr, (balances.get(addr) ?? 0n) + amount);
  const pool = new MockPoolAdapter(1_000_000n, (shard, amount) => credit(shard, amount));

  const fakeChain = { passphrase: "mock", payerAddress: Keypair.random().publicKey(), readState: async (v: string) => states.get(v) } as unknown as Chain;
  const { server } = createRelayer({ chain: fakeChain, network: "mock", now: () => nowSec() * 1000 });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const relayerUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

  const submitter = {
    mode: "relayer" as const,
    async submit(req: { vault: string; method: string; params: Record<string, string | string[]> }) {
      const st = states.get(req.vault) ?? fail(2);
      const p = req.params;
      const pk = typeof p.pk === "string" ? hexToBytes(p.pk) : undefined;
      const isOwner = () => !!pk && eq(sha256(pk), st.owner_hash);
      const now = BigInt(nowSec());
      switch (req.method) {
        case "check_in": {
          if (!isOwner()) fail(1);
          const at = BigInt(p.signed_at as string);
          if (at <= st.last_seen || at > now) fail(2);
          st.last_seen = at;
          st.claim_opened_at = null;
          claimant.delete(req.vault);
          break;
        }
        case "spend": {
          if (!isOwner()) fail(1);
          const amount = BigInt(p.amount as string);
          if ((balances.get(req.vault) ?? 0n) < amount) throw new Error("simulation failed: insufficient balance");
          balances.set(req.vault, (balances.get(req.vault) ?? 0n) - amount);
          credit(p.to as string, amount);
          break;
        }
        case "set_heir":
          if (!isOwner()) fail(1);
          st.heir_commit = hexToBytes(p.heir_commit as string);
          break;
        case "open_claim": {
          if (st.claim_opened_at != null) fail(9);
          if (!pk || !eq(heirCommit(pk, hexToBytes(p.salt as string)), st.heir_commit)) fail(6);
          if (now < st.last_seen + (st.period ?? 0n)) fail(5);
          st.claim_opened_at = now;
          claimant.set(req.vault, sha256(pk!));
          break;
        }
        case "finish_claim": {
          const who = claimant.get(req.vault);
          if (st.claim_opened_at == null || !who) fail(8);
          if (!pk || !eq(sha256(pk), who!)) fail(6);
          if (now < st.claim_opened_at! + (st.grace ?? 0n) + (st.delay_used ?? 0n)) fail(7);
          st.owner_hash = who!;
          st.heir_commit = new Uint8Array(32);
          st.claim_opened_at = null;
          st.last_seen = now;
          claimant.delete(req.vault);
          break;
        }
        default:
          throw new Error(`mock backend does not model ${req.method}`);
      }
      st.nonce += 1n;
      txs++;
      return `MOCK-tx-${++n}`;
    },
    async createShard(q: { salt: string; ownerHash: string; heirCommit: string; period: number; grace: number }) {
      txs++;
      const shard = StrKey.encodeContract(Buffer.alloc(32, ++n));
      states.set(shard, { nonce: 0n, last_seen: BigInt(nowSec() - 30), period: BigInt(q.period), grace: BigInt(q.grace), delay_used: 0n, owner_hash: hexToBytes(q.ownerHash), heir_commit: hexToBytes(q.heirCommit), guardian_commit: null, claim_opened_at: null });
      return { shard, hash: `MOCK-create-${n}` };
    },
  };
  const reader = {
    readState: async (v: string) => states.get(v) ?? fail(2),
    listShards: async () => [...states.keys()],
    balanceOf: async (a: string) => balances.get(a) ?? 0n,
  };

  const makeCtx = (parsed: Parsed, env: Record<string, string | undefined>, capture: { onLine: (l: string) => void }, homeFor = home): Ctx =>
    buildCtxFromParts({
      parsed, env, home: homeFor, relayerUrl, submitter, reader, pool: () => pool, rng: csprng, now: nowSec, factory: "CMOCKFACTORY", nativeToken: NATIVE,
      sleep: (ms) => new Promise((r) => setTimeout(r, Math.min(ms, 300))), // fast, but visibly in steps
      networkName: "testnet", baseLabels: ["MOCK backend (no real chain, no real funds)"], out: { capture: true, onLine: capture.onLine },
    });
  return {
    home, relayerUrl, nativeToken: NATIVE,
    stats: () => ({ txs, poolWithdrawals: pool.withdrawals.length }),
    /** Move the fake clock forward so demo timers can be walked through in a test. */
    advance: (seconds: number) => void (offset += seconds),
    balance: (a: string) => balances.get(a) ?? 0n,
    states,
    submitter,
    /** Fake price sources for the notary report: two close, one wild, so the outlier rule is visible. */
    feeds: (): PriceFeed[] => ["MOCK-A", "MOCK-B", "MOCK-C"].map((name, i) => ({ name, read: async () => ({ price: [0.1, 0.11, 0.5][i], updatedAt: nowSec() - 30 }) })),
    makeCtx,
    baseCtx: (env: Record<string, string | undefined>) => makeCtx({ positionals: [], flags: {} }, env, { onLine: () => undefined }),
    close: () => server.close(),
  };
}
