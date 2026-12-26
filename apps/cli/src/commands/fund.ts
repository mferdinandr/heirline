import { makeSchedule, suggestDeposit } from "@heirline/core";
import { CliError, num, type Parsed } from "../args.js";
import { planPath, type Ctx } from "../ctx.js";
import { xlm } from "../estimate.js";
import { allShards, loadPlan, savePlan } from "../plan-state.js";
import { shuffle } from "./common.js";

/**
 * `fund`: pool deposit, then one withdrawal per shard at distinct random times, in random order.
 * Without --yes it only prints what it would do. The pool is testnet-only and unaudited.
 */
export async function fund(c: Ctx, p: Parsed) {
  if (c.networkName !== "testnet") throw new CliError("the private pool exists on testnet only; do not fund through it on this network");
  const plan = loadPlan(planPath(c));
  const shards = allShards(plan).filter(({ shard }) => !shard.fundedTx);
  if (shards.some(({ shard }) => !shard.address)) throw new CliError("some shards are not created yet; run `invite collect --yes` first");
  if (shards.length === 0) {
    c.out.line("Nothing to fund: every shard is already funded.");
    return c.out.result({ ok: true, funded: 0 });
  }
  const denom = BigInt(plan.denomination);
  const pool = c.pool();
  const fee = await pool.poolFee();
  const need = denom * BigInt(shards.length) + fee * BigInt(shards.length);
  const have = await pool.balance();
  const skipDeposit = p.flags["skip-deposit"] === true || have >= need;
  const deposit = skipDeposit ? 0n : suggestDeposit(denom * BigInt(shards.length), shards.length, fee, fee * 5n, c.rng) - have;
  const gapMs = num(p.flags, "min-gap-seconds", plan.demo ? 5 : 60) * 1000;
  const windowMs = num(p.flags, "window-hours", 24) * 3_600_000;
  const start = c.now() * 1000;
  const times = makeSchedule({ count: shards.length, startMs: start, windowMs: plan.demo ? (shards.length - 1) * gapMs + 10_000 : windowMs, minGapMs: gapMs, rng: c.rng });
  const order = shuffle(shards, c.rng);

  c.out.line(`${pool.isMock ? "MOCK pool: no real funds move. " : ""}Fund ${shards.length} shard(s) of ${xlm(denom)} XLM each.`);
  c.out.line(deposit > 0n ? `Deposit ${xlm(deposit)} XLM (covers fees plus a random spare, so it does not equal the plan total).` : "Deposit skipped: the pool already holds enough.");
  c.out.line(`Withdrawals spread over ${Math.round((times[times.length - 1] - start) / 1000)}s at distinct times, in random order.`);
  if (p.flags.yes !== true) {
    c.out.line("Not confirmed: nothing was sent. Re-run with --yes.");
    return c.out.result({ ok: true, confirmed: false, shards: shards.length, deposit });
  }
  let depositTx: string | undefined;
  if (deposit > 0n) {
    depositTx = (await pool.deposit(deposit)).txHash;
    c.out.line(`Deposited. tx ${depositTx}`);
  }
  const done: { shard: string; txHash: string; remaining: bigint }[] = [];
  for (let i = 0; i < order.length; i++) {
    await c.sleep(Math.max(0, times[i] - c.now() * 1000));
    const { shard } = order[i];
    const r = await pool.withdrawTo(shard.address!, denom, { ownerAddresses: [] });
    shard.fundedTx = r.txHash;
    savePlan(planPath(c), plan);
    done.push({ shard: shard.address!, txHash: r.txHash, remaining: r.remaining });
    c.out.line(`shard ${shard.ownerIndex} funded (${xlm(denom)} XLM). tx ${r.txHash}. Pool balance left: ${xlm(r.remaining)} XLM`);
  }
  c.out.result({ ok: true, confirmed: true, depositTx, funded: done.length, poolRemaining: done.length ? done[done.length - 1].remaining : have, withdrawals: done });
}
