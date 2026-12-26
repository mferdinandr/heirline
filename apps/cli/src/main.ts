// Heirline CLI. Usage: heirline <command> [flags]. See apps/cli/README.md.
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { Address, Keypair } from "@stellar/stellar-sdk";
import { csprng } from "@heirline/core";
import { MockPoolAdapter, SppCliAdapter, type PoolAdapter } from "@heirline/pool-adapter";
import { Chain } from "@heirline/relayer";
import { CliError, parseArgs, str, type Parsed } from "./args.js";
import { run } from "./run.js";
import { Out, type OutOptions } from "./out.js";
import type { Ctx, Submitter } from "./ctx.js";

const NETWORKS = JSON.parse(readFileSync(new URL("../../../config/networks.json", import.meta.url), "utf8")) as Record<string, { passphrase: string; rpcUrl: string | null; pool: { xlm: string | null }; factory?: string; nativeToken?: string }>;

export function buildCtx(parsed: Parsed, env: Record<string, string | undefined>, outExtra: Partial<OutOptions> = {}): Ctx {
  const f = parsed.flags;
  const home = str(f, "home") ?? env.HEIRLINE_HOME ?? join(homedir(), ".heirline");
  const networkName = str(f, "network") ?? "testnet";
  const net = NETWORKS[networkName];
  if (!net) throw new CliError(`unknown network ${networkName}`);
  const rpcUrl = str(f, "rpc") ?? net.rpcUrl;
  if (!rpcUrl) throw new CliError(`no RPC URL for ${networkName}; pass --rpc`);
  const relayerUrl = str(f, "relayer") ?? env.HEIRLINE_RELAYER;
  const payerSecret = env.HEIRLINE_FEE_PAYER_SECRET;
  const readAccount = env.HEIRLINE_READ_ACCOUNT;

  // Reads need any existing account as the simulation source; sending needs a fee payer (own, or the relayer's).
  let chainCache: Chain | undefined;
  const getChain = async (): Promise<Chain> => {
    if (chainCache) return chainCache;
    let payer: Keypair | string | undefined = payerSecret ? Keypair.fromSecret(payerSecret) : readAccount;
    if (!payer && relayerUrl) payer = ((await (await fetch(`${relayerUrl}/status`)).json()) as { feePayer: string }).feePayer; // any funded account can be the read source
    if (!payer) throw new CliError("cannot read the chain: set --relayer, HEIRLINE_READ_ACCOUNT or HEIRLINE_FEE_PAYER_SECRET");
    return (chainCache = new Chain(rpcUrl, net.passphrase, payer));
  };
  const factory = str(f, "factory") ?? env.HEIRLINE_FACTORY ?? net.factory;

  const submitter: Submitter = relayerUrl
    ? {
        mode: "relayer",
        async submit(req) {
          const r = await fetch(`${relayerUrl}/submit`, { method: "POST", body: JSON.stringify(req) });
          const j = (await r.json()) as { txHash?: string; id?: string; message?: string };
          if (!r.ok) throw new CliError(`relayer refused: ${j.message ?? r.status}`);
          return j.txHash ?? `queued:${j.id}`;
        },
        async createShard(q) {
          const r = await fetch(`${relayerUrl}/shard`, { method: "POST", body: JSON.stringify({ salt: q.salt, owner_hash: q.ownerHash, heir_commit: q.heirCommit, period: String(q.period), grace: String(q.grace) }) });
          const j = (await r.json()) as { hash?: string; shard?: string; message?: string };
          if (!r.ok || !j.shard || !j.hash) throw new CliError(`relayer could not create the shard: ${j.message ?? r.status}`);
          return { shard: j.shard, hash: j.hash };
        },
      }
    : {
        mode: "direct",
        async submit(req) {
          if (!payerSecret) throw new CliError("no relayer and no fee payer: set --relayer or HEIRLINE_FEE_PAYER_SECRET");
          return (await getChain()).submitAction(req);
        },
        async createShard(q) {
          if (!payerSecret || !factory) throw new CliError("direct shard creation needs HEIRLINE_FEE_PAYER_SECRET and a factory");
          const { hexToBytes } = await import("@noble/hashes/utils.js");
          return (await getChain()).createShard(factory, { salt: hexToBytes(q.salt), ownerHash: hexToBytes(q.ownerHash), heirCommit: hexToBytes(q.heirCommit), period: BigInt(q.period), grace: BigInt(q.grace) });
        },
      };

  const pool = (): PoolAdapter => {
    if (str(f, "pool") === "mock") return new MockPoolAdapter();
    const account = str(f, "spp-account") ?? env.HEIRLINE_SPP_ACCOUNT;
    const poolId = net.pool.xlm;
    if (!account || !poolId) throw new CliError("real pool needs --spp-account (a `stellar keys` alias) and a configured pool; use --pool mock to try it without funds");
    return new SppCliAdapter({ account, signAs: str(f, "spp-sign-as") ?? env.HEIRLINE_SPP_SIGN_AS, pool: poolId });
  };

  const demo = f.demo === true || (existsSync(join(home, "plan.json")) && (JSON.parse(readFileSync(join(home, "plan.json"), "utf8")) as { demo?: boolean }).demo === true);
  const labels = [networkName, ...(demo ? ["DEMO timers (short on purpose)"] : []), ...(str(f, "pool") === "mock" ? ["MOCK pool (no real funds)"] : [])];
  const out = new Out({ json: f.json === true, labels, verbose: f.verbose === true, ...outExtra });
  return {
    home, out, env, now: () => Math.floor(Date.now() / 1000), rng: csprng, sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
    networkPassphrase: net.passphrase, networkName, relayerUrl, submitter, reader: { readState: async (v) => (await getChain()).readState(v), listShards: async (f, n) => (await getChain()).listShards(f, n), balanceOf: async (a) => (net.nativeToken ? ((await (await getChain()).read(net.nativeToken, "balance", [new Address(a).toScVal()])) as bigint) : 0n) }, pool, fetch, factory, nativeToken: net.nativeToken,
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const parsed = parseArgs(process.argv.slice(2));
  try {
    const ctx = buildCtx(parsed, process.env);
    await run(ctx, parsed);
  } catch (e) {
    console.error(`error: ${(e as Error).message}`);
    process.exitCode = 1;
  }
}
