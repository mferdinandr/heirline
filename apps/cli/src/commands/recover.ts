import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { bytesToHex } from "@noble/hashes/utils.js";
import { DEFAULT_SCAN_KEYS, matchHeirShards, matchOwnerShards, seedToWords, wordsToSeed, type HeirPackageV1, type ShardView } from "@heirline/core";
import { CliError, num, str, type Parsed } from "../args.js";
import { keyPath, loadRoleSeed, passphrase, planPath, type Ctx } from "../ctx.js";
import { saveSeed } from "../keystore.js";
import { CLI_PLAN_VERSION, savePlan, type CliPlan } from "../plan-state.js";

const roleOf = (p: Parsed): "owner" | "heir" => {
  const r = str(p.flags, "role") ?? "heir";
  if (r !== "owner" && r !== "heir") throw new CliError("--role must be owner or heir");
  return r;
};

/** Read every shard the factory announced. Needs a factory and an RPC that still holds the events. */
async function readViews(c: Ctx, p: Parsed): Promise<(ShardView & { period?: bigint; grace?: bigint })[]> {
  const factory = str(p.flags, "factory") ?? c.factory;
  if (!factory) throw new CliError("no factory configured; pass --factory");
  const addresses = await c.reader.listShards(factory, num(p.flags, "lookback-ledgers", 100_000));
  c.out.debug(`${addresses.length} shard(s) announced by the factory in range`);
  const views: (ShardView & { period?: bigint; grace?: bigint })[] = [];
  for (const address of addresses) {
    const st = await c.reader.readState(address).catch(() => null);
    if (st) views.push({ address, owner_hash: st.owner_hash, heir_commit: st.heir_commit, period: st.period, grace: st.grace });
  }
  return views;
}

/** `scan`: find your shards on chain with your key alone (no plan package). Read-only. */
export async function scan(c: Ctx, p: Parsed) {
  const role = roleOf(p);
  const seed = loadRoleSeed(c, role);
  const views = await readViews(c, p);
  const max = num(p.flags, "max-keys", DEFAULT_SCAN_KEYS);
  if (role === "heir") {
    const found = matchHeirShards(views, seed, max);
    const view = new Map(views.map((v) => [v.address, v]));
    for (const f of found) c.out.line(`shard ${f.heirIndex}: ${f.address}${f.takenOver ? " (control already moved to your key)" : ""}`);
    if (found.length === 0) c.out.line("No shard matches your key in the scanned range. Try a larger --lookback-ledgers or ask the owner for your package file.");
    const out = str(p.flags, "out");
    if (out) {
      const pkg: HeirPackageV1 = {
        version: 1, network: c.networkPassphrase, heirId: "me",
        shards: found.map((f) => ({ index: f.heirIndex, address: f.address, saltHex: "", commitmentHex: bytesToHex(view.get(f.address)!.heir_commit) })),
      };
      writeFileSync(out, JSON.stringify(pkg, null, 2));
      c.out.line(`Wrote ${found.length} shard(s) to ${out}`);
    }
    return c.out.result({ ok: true, role, shards: found });
  }
  const found = matchOwnerShards(views, seed, max);
  for (const f of found) c.out.line(`owner key #${f.ownerIndex}: ${f.address}`);
  c.out.result({ ok: true, role, shards: found });
}

/**
 * `recover --role owner|heir --words-file f`: rebuild the encrypted key file from the 24 words, then scan the chain.
 * For an owner it also rebuilds a minimal plan.json (heir labels are not on chain, so all shards sit under "recovered").
 */
export async function recover(c: Ctx, p: Parsed) {
  const role = roleOf(p);
  const wordsFile = str(p.flags, "words-file");
  if (!wordsFile) throw new CliError("pass --words-file <file with your 24 words>");
  if (existsSync(keyPath(c, role))) throw new CliError(`${keyPath(c, role)} already exists; move it away first if you really want to replace it`);
  const seed = wordsToSeed(readFileSync(wordsFile, "utf8"));
  c.out.guard(seed);
  c.out.guard(seedToWords(seed));
  saveSeed(keyPath(c, role), seed, passphrase(c));
  c.out.line(`${role} key restored from your recovery words.`);
  const views = await readViews(c, p);
  const max = num(p.flags, "max-keys", DEFAULT_SCAN_KEYS);
  if (role === "heir") {
    const found = matchHeirShards(views, seed, max);
    const out = str(p.flags, "out") ?? join(c.home, "recovered.pkg.json");
    const view = new Map(views.map((v) => [v.address, v]));
    const pkg: HeirPackageV1 = { version: 1, network: c.networkPassphrase, heirId: "me", shards: found.map((f) => ({ index: f.heirIndex, address: f.address, saltHex: "", commitmentHex: bytesToHex(view.get(f.address)!.heir_commit) })) };
    writeFileSync(out, JSON.stringify(pkg, null, 2));
    c.out.line(`Found ${found.length} shard(s); package written to ${out}. You can claim with \`claim open --package ${out}\`.`);
    return c.out.result({ ok: true, role, found: found.length, package: out });
  }
  const found = matchOwnerShards(views, seed, max);
  const first = views.find((v) => v.address === found[0]?.address);
  const plan: CliPlan = {
    version: CLI_PLAN_VERSION, network: c.networkName, demo: Number(first?.period ?? 0) <= 3600, token: "XLM", denomination: "0", total: "0", remainder: "0",
    period: Number(first?.period ?? 0), grace: Number(first?.grace ?? 0),
    heirs: [{ id: "recovered", bps: 10_000, shards: found.map((f) => ({ ownerIndex: f.ownerIndex, heirIndex: -1, address: f.address, commitmentHex: bytesToHex(views.find((v) => v.address === f.address)!.heir_commit) })) }],
  };
  if (!existsSync(planPath(c))) savePlan(planPath(c), plan);
  c.out.line(`Found ${found.length} shard(s). They are listed under the heir name "recovered": heir names and amounts are not on chain. \`check-in\` works now.`);
  c.out.result({ ok: true, role, found: found.length });
}
