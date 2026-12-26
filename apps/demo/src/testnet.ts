import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { AddressInfo } from "node:net";
import { Address, Keypair } from "@stellar/stellar-sdk";
import { buildCtx, parseArgs, run } from "@heirline/cli";
import { Chain, createRelayer } from "@heirline/relayer";
import type { Who, World } from "./world.js";

const NETWORKS = JSON.parse(readFileSync(new URL("../../../config/networks.json", import.meta.url), "utf8")).testnet as { passphrase: string; rpcUrl: string; factory: string; nativeToken: string };

const stellarKey = (alias: string) => execFileSync("stellar", ["keys", "show", alias], { encoding: "utf8" }).trim();

async function friendbot(pub: string) {
  const r = await fetch(`https://friendbot.stellar.org/?addr=${pub}`);
  if (!r.ok) throw new Error(`friendbot refused ${pub}: ${r.status}`);
}

/**
 * The nine scenarios on Stellar testnet with DEMO timers and the real Stellar Private Payments pool (testnet-only, unaudited).
 * Needs: `stellar` and `spp` on PATH, and two `stellar keys` aliases. Defaults: HEIRLINE_SPP_ACCOUNT=heirline-dev (pool owner),
 * HEIRLINE_SPP_SIGN_AS=heirline-relayer (fee payer for pool calls and for the relayer). Heirs pay their own fees from a fresh,
 * friendbot-funded test account that is NOT theirs-by-key: it only stands in for "whoever submits", the heir keys stay on the heir device.
 */
export async function testnetWorld(): Promise<World> {
  const sppAccount = process.env.HEIRLINE_SPP_ACCOUNT ?? "heirline-dev";
  const signAs = process.env.HEIRLINE_SPP_SIGN_AS ?? "heirline-relayer";
  let relayerSecret = process.env.HEIRLINE_RELAYER_SECRET;
  try { relayerSecret ??= stellarKey(signAs); } catch {
    throw new Error(`testnet demo needs a funded testnet fee payer: set HEIRLINE_RELAYER_SECRET or create the \`stellar keys\` alias "${signAs}" (and "${sppAccount}" with a pool balance). Without them run \`make demo-offline\`.`);
  }
  const direct = Keypair.random();
  await friendbot(direct.publicKey());
  const dest = Keypair.random(); // receives the spend; separate from the fee payer so fees do not blur the amount
  await friendbot(dest.publicKey());
  const chain = new Chain(NETWORKS.rpcUrl, NETWORKS.passphrase, Keypair.fromSecret(relayerSecret));
  const { server } = createRelayer({ chain, factory: NETWORKS.factory, network: "testnet" });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const relayerUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

  const root = mkdtempSync(join(tmpdir(), "heirline-demo-"));
  const homes: Record<Who, string> = { owner: join(root, "owner"), alice: join(root, "alice"), bob: join(root, "bob") };
  const hashes: World["hashes"] = [];
  const sleep = (s: number) => new Promise((r) => setTimeout(r, s * 1000));

  return {
    mode: "testnet",
    labels: ["testnet (no real value)", "DEMO timers (60 s period, 40 s grace): waits are real", "Stellar Private Payments pool: testnet-only and unaudited"],
    async cli(who, ...argv) {
      const viaRelayer = who === "owner" || argv[0] === "invite";
      const env = { HEIRLINE_PASSPHRASE: `${who} demo passphrase`, HEIRLINE_SPP_ACCOUNT: sppAccount, HEIRLINE_SPP_SIGN_AS: signAs, ...(viaRelayer ? { HEIRLINE_RELAYER: relayerUrl } : { HEIRLINE_FEE_PAYER_SECRET: direct.secret() }) };
      const parsed = parseArgs([...argv, "--home", homes[who]]);
      const ctx = buildCtx(parsed, env, { write: () => undefined });
      const inner = ctx.submitter;
      ctx.submitter = {
        ...inner,
        submit: async (req) => { const h = await inner.submit(req); hashes.push({ what: `${argv.join(" ")} (${who})`, shard: req.vault, hash: h }); return h; },
        createShard: async (q) => { const r = await inner.createShard(q); hashes.push({ what: "create shard", shard: r.shard, hash: r.hash }); return r; },
      };
      const before = ctx.out.lines.length;
      await run(ctx, parsed);
      return ctx.out.lines.slice(before).join("\n");
    },
    advance: async (s) => { await sleep(s); },
    state: (a) => chain.readState(a),
    balance: async (a) => (await chain.read(NETWORKS.nativeToken, "balance", [new Address(a).toScVal()])) as bigint,
    home: (who) => homes[who],
    nativeToken: NETWORKS.nativeToken,
    destination: () => dest.publicKey(),
    hashes,
    note: (t) => console.log(`     note: ${t}`),
    close: () => void server.close(),
  };
}
