import { writeFileSync } from "node:fs";
import { splitShards, XLM_DENOMINATIONS, heirView, type PlanV1, type ShardEntry } from "@heirline/core";
import { parseAmount } from "@heirline/pool-adapter";
import { CliError, need, num, str, type Parsed } from "../args.js";
import { planPath, type Ctx } from "../ctx.js";
import { estimate, xlm } from "../estimate.js";
import { allShards, CLI_PLAN_VERSION, loadPlan, savePlan, type CliPlan } from "../plan-state.js";

const DAY = 86_400;

/** "alice:60,bob:40" -> [{id, bps}]. Percentages may have up to 2 decimals. */
export function parseHeirs(s: string): { id: string; bps: number }[] {
  const out = s.split(",").map((x) => {
    const [id, pct] = x.split(":");
    const bps = Math.round(Number(pct) * 100);
    if (!id || !/^[\w.-]+$/.test(id) || !Number.isFinite(bps) || bps <= 0) throw new CliError(`bad heir entry "${x}", expected name:percent`);
    return { id, bps };
  });
  if (new Set(out.map((h) => h.id)).size !== out.length) throw new CliError("heir names must be unique");
  if (out.reduce((a, h) => a + h.bps, 0) !== 10_000) throw new CliError("percentages must add up to 100");
  return out;
}

/** `plan create`: compute the split, show cost and privacy score. Saves only with --yes and never sends a transaction. */
export async function planCreate(c: Ctx, p: Parsed) {
  const heirs = parseHeirs(need(p.flags, "heirs"));
  const total = parseAmount(need(p.flags, "total"));
  const demo = p.flags.demo === true;
  const dens = str(p.flags, "denominations");
  const denominations = dens ? dens.split(",").map((d) => parseAmount(d)) : XLM_DENOMINATIONS;
  const split = splitShards(total, heirs, denominations);
  const minGapMs = demo ? 5_000 : 60_000;
  const est = estimate(split, { poolDepositors: num(p.flags, "depositors", 0), sameFeePayer: false, minGapMs });
  const period = demo ? 60 : num(p.flags, "period-days", 30) * DAY;
  const grace = demo ? 40 : num(p.flags, "grace-days", 14) * DAY;

  c.out.line(`Plan: ${xlm(total)} XLM for ${heirs.length} heir(s)`);
  c.out.line(`Shard size ${xlm(split.denomination)} XLM, ${split.shardTotal} shard(s): ${Object.entries(split.shardsByHeir).map(([id, n]) => `${id} ${n}`).join(", ")}`);
  if (split.remainder > 0n) c.out.line(`Remainder not placed in shards: ${xlm(split.remainder)} XLM (stays with you)`);
  c.out.line(`Check-in every ${demo ? `${period}s (DEMO timers)` : `${period / DAY} days`}, grace ${demo ? `${grace}s` : `${grace / DAY} days`}`);
  c.out.line(`Estimated cost (testnet-measured; mainnet differs): creation ${xlm(est.creation)} XLM, first 45 days of rent ${xlm(est.rentPer45Days)} XLM, pool fees ${xlm(est.poolFees)} XLM, total ${xlm(est.upfront)} XLM`);
  c.out.line(`Rent repeats about every 45 days per shard; the keeper must refresh idle shards.`);
  c.out.line(`Privacy score: ${est.score.score}/100 (${est.score.level}), advisory only`);
  for (const w of est.score.warnings) c.out.line(`  ! ${w}`);
  if (est.score.warnings.every((w) => !w.includes("Few depositors"))) c.out.line("  (pool size not checked; pass --depositors N)");

  const confirmed = p.flags.yes === true;
  if (!confirmed) c.out.line("Not confirmed: nothing was saved or sent. Re-run with --yes to save this plan.");
  else {
    let n = 0;
    const plan: CliPlan = {
      version: CLI_PLAN_VERSION, network: c.networkName, demo, token: "XLM", denomination: split.denomination.toString(), total: total.toString(),
      remainder: split.remainder.toString(), period, grace,
      heirs: heirs.map((h) => ({ id: h.id, bps: h.bps, shards: Array.from({ length: split.shardsByHeir[h.id] }, (_, heirIndex) => ({ ownerIndex: n++, heirIndex })) })),
    };
    savePlan(planPath(c), plan);
    c.out.line(`Plan saved to ${planPath(c)}`);
  }
  c.out.result({ confirmed, shards: split.shardTotal, shardsByHeir: split.shardsByHeir, denomination: split.denomination, remainder: split.remainder, estimate: { creation: est.creation, rentPer45Days: est.rentPer45Days, poolFees: est.poolFees, total: est.upfront }, privacy: est.score });
}

/** Per-heir view of the plan. Contains only that heir's shards: no amounts, no percentages, no other heirs. */
export async function packageExport(c: Ctx, p: Parsed) {
  const plan = loadPlan(planPath(c));
  const heirId = p.flags.notary === true ? "" : need(p.flags, "heir");
  const v1: PlanV1 = {
    version: 1,
    network: c.networkPassphrase,
    heirs: plan.heirs.map((h) => ({
      id: h.id,
      shards: h.shards.map((s): ShardEntry => {
        if (!s.address || !s.commitmentHex) throw new CliError(`shard ${s.ownerIndex} of ${h.id} is not created yet`);
        return { index: s.heirIndex, address: s.address, saltHex: "", commitmentHex: s.commitmentHex };
      }),
    })),
  };
  const out = need(p.flags, "out");
  if (p.flags.notary === true) {
    // For a notary: every shard's address and commitment, with pseudonymous heir labels. No keys, no amounts, no percentages.
    const view: PlanV1 = { ...v1, heirs: v1.heirs.map((h, i) => ({ ...h, id: `heir-${i + 1}` })) };
    writeFileSync(out, JSON.stringify(view, null, 2));
    c.out.line(`Wrote the notary view (${view.heirs.reduce((a, h) => a + h.shards.length, 0)} shard(s)) to ${out}. It holds no keys.`);
    return c.out.result({ ok: true, notary: true, out });
  }
  const pkg = heirView(v1, heirId);
  writeFileSync(out, JSON.stringify(pkg, null, 2));
  c.out.line(`Wrote ${pkg.shards.length} shard(s) for ${heirId} to ${out}. Give this file to the heir; it holds no keys.`);
  c.out.result({ ok: true, heir: heirId, shards: pkg.shards.length, out });
}

export { allShards };
