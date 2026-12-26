import { jitterSignedAt } from "@heirline/core";
import { CliError, need, num, type Parsed } from "../args.js";
import { keypair, loadRoleSeed, planPath, type Ctx } from "../ctx.js";
import { allShards, loadPlan } from "../plan-state.js";
import { signAndSend } from "./common.js";

/** The ledger clock trails the wall clock by a few seconds; a signed_at newer than the ledger time is rejected (InvalidTime). */
export const LEDGER_LAG_SECONDS = 10;

/** `check-in`: one signed check-in per shard, each with its own slightly earlier signed_at. Never in the future. */
export async function checkIn(c: Ctx, p: Parsed) {
  const plan = loadPlan(planPath(c));
  const seed = loadRoleSeed(c, "owner");
  const skew = num(p.flags, "skew-seconds", plan.demo ? 3 : 600);
  const windowSeconds = num(p.flags, "window-seconds", 0);
  const results: { shard: string; signedAt?: number; tx?: string; skipped?: string }[] = [];
  for (const { shard } of allShards(plan)) {
    if (!shard.address) throw new CliError(`shard ${shard.ownerIndex} has no address yet`);
    const key = keypair(c, seed, "owner", shard.ownerIndex);
    let signedAt = 0;
    let skipped: string | undefined;
    const tx = await signAndSend(c, {
      method: "check_in", vault: shard.address, key, windowSeconds: windowSeconds || undefined,
      params: (st) => {
        const now = c.now() - LEDGER_LAG_SECONDS;
        signedAt = Math.max(jitterSignedAt(now, skew, c.rng), Number(st.last_seen) + 1);
        if (signedAt > now) throw new CliError(`shard ${shard.ownerIndex} was checked in or created a few seconds ago; try again shortly`);
        return { signed_at: String(signedAt) };
      },
    }).catch((e) => {
      if (e instanceof CliError) {
        skipped = e.message;
        return undefined;
      }
      throw e;
    });
    results.push(skipped ? { shard: shard.address, skipped } : { shard: shard.address, signedAt, tx });
    c.out.line(skipped ? `shard ${shard.ownerIndex}: skipped (${skipped})` : `shard ${shard.ownerIndex}: checked in, signed_at ${signedAt}, tx ${tx}`);
  }
  c.out.result({ ok: true, count: results.length, results });
}

/** Owner `spend`: move funds out of one shard. Owner key #n signs; the destination is whatever you pass. */
export async function spendOwner(c: Ctx, p: Parsed) {
  const plan = loadPlan(planPath(c));
  const addr = need(p.flags, "shard");
  const hit = allShards(plan).find(({ shard }) => shard.address === addr);
  if (!hit) throw new CliError("that shard is not in your plan");
  const key = keypair(c, loadRoleSeed(c, "owner"), "owner", hit.shard.ownerIndex);
  const tx = await signAndSend(c, { method: "spend", vault: addr, key, params: () => ({ token: need(p.flags, "token"), to: need(p.flags, "to"), amount: need(p.flags, "amount") }) });
  c.out.line(`spent from ${addr}. tx ${tx}`);
  c.out.result({ ok: true, tx });
}

