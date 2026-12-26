// Usage: tsx src/main.ts keeper.json [--dry-run] [--once]
// keeper.json: { "relayerUrl", "rpcUrl", "network", "leadHours", "intervalSeconds", "webhookUrl"?, "shards": [{ "address", "label"?, "contacts": { "owner": [], "guardians": [] } }] }
// RELAYER_SECRET (fee payer, read-only use here) is needed only to simulate reads. The keeper holds no vault key.
import { readFileSync } from "node:fs";
import { Chain } from "@heirline/relayer";
import { Keypair } from "@stellar/stellar-sdk";
import { relayerKeeperChain } from "./chain.js";
import { DAY_LEDGERS, Keeper, type ShardConfig } from "./keeper.js";
import { ConsoleNotifier, WebhookNotifier } from "./notify.js";

const [file, ...flags] = process.argv.slice(2);
if (!file) throw new Error("usage: tsx src/main.ts keeper.json [--dry-run] [--once]");
const cfg = JSON.parse(readFileSync(file, "utf8")) as {
  relayerUrl: string; rpcUrl?: string; passphrase?: string; leadHours?: number; intervalSeconds?: number; webhookUrl?: string; shards: ShardConfig[];
};
const secret = process.env.RELAYER_SECRET;
if (!secret) throw new Error("set RELAYER_SECRET (any funded account, used only to simulate reads)");
const chain = new Chain(cfg.rpcUrl ?? "https://soroban-testnet.stellar.org", cfg.passphrase ?? "Test SDF Network ; September 2015", Keypair.fromSecret(secret));
const dryRun = flags.includes("--dry-run");
const keeper = new Keeper({
  chain: relayerKeeperChain(chain, cfg.relayerUrl),
  notifier: cfg.webhookUrl ? new WebhookNotifier(cfg.webhookUrl) : new ConsoleNotifier(),
  now: () => Math.floor(Date.now() / 1000),
  leadSeconds: (cfg.leadHours ?? 72) * 3600,
  refreshBelowLedgers: 12 * DAY_LEDGERS,
  dryRun,
  log: console.log,
  stateFile: process.env.KEEPER_STATE,
});
const pass = async () => {
  const r = await keeper.runOnce(cfg.shards);
  console.log(`[keeper] alerts=${r.alerts.length} refreshed=${r.refreshed.length} errors=${r.errors.length}${dryRun ? " (dry run: nothing sent)" : ""}`);
  for (const e of r.errors) console.log(`[keeper] error ${e.shard}: ${e.error}`);
};
await pass();
if (!flags.includes("--once")) setInterval(() => void pass(), (cfg.intervalSeconds ?? 3600) * 1000);
