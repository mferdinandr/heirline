import { CliError, need, num, str, type Parsed } from "../args.js";
import { planPath, type Ctx } from "../ctx.js";
import { loadPlan, recomputeBps, savePlan } from "../plan-state.js";
import { openInvite } from "./invite.js";

/**
 * `heir change --from alice --to carol [--count n]` and `split change --from A --to B --count n`.
 * Both ask the receiving heir for fresh commitments (an invite), then `invite collect --yes` swaps heir_commit on the
 * live shards. No funds move. The old heir's key stops working for these shards as soon as the swap lands.
 */
export async function reassign(c: Ctx, p: Parsed) {
  const plan = loadPlan(planPath(c));
  const fromId = need(p.flags, "from");
  const toId = need(p.flags, "to");
  const from = plan.heirs.find((h) => h.id === fromId);
  if (!from) throw new CliError("unknown --from heir");
  if (fromId === toId) throw new CliError("--from and --to must differ");
  const movable = from.shards.filter((s) => s.address && s.commitmentHex && !s.pending);
  const count = num(p.flags, "count", movable.length);
  if (count < 1 || count > movable.length) throw new CliError(`${fromId} has ${movable.length} movable shard(s); choose --count 1..${movable.length}`);
  const picked = movable.slice(-count);
  const to = plan.heirs.find((h) => h.id === toId);
  const startIndex = to ? Math.max(-1, ...to.shards.map((s) => s.heirIndex)) + 1 : 0;
  c.out.line(`Move ${count} shard(s) from ${fromId} to ${toId}${to ? "" : " (new heir)"}. No funds move; only who may claim changes.`);
  const link = await openInvite(c, plan, { heir: toId, kind: "reassign", ownerIndexes: picked.map((s) => s.ownerIndex), startIndex, from: fromId, ttlHours: num(p.flags, "ttl-hours", 72) });
  c.out.line("After the heir accepts, run `invite collect --yes` to apply the change.");
  c.out.result({ ok: true, from: fromId, to: toId, shards: count, link });
}

/** `shards add --heir alice --count 2`: more shards for an existing heir, funded later with the normal `fund` flow. */
export async function shardsAdd(c: Ctx, p: Parsed) {
  const plan = loadPlan(planPath(c));
  const heir = plan.heirs.find((h) => h.id === need(p.flags, "heir"));
  if (!heir) throw new CliError("unknown heir");
  const count = num(p.flags, "count", 0);
  if (!Number.isInteger(count) || count < 1) throw new CliError("--count must be a positive whole number");
  const all = plan.heirs.flatMap((h) => h.shards);
  const nextOwner = Math.max(-1, ...all.map((s) => s.ownerIndex)) + 1;
  const nextHeir = Math.max(-1, ...heir.shards.map((s) => s.heirIndex)) + 1;
  const added = Array.from({ length: count }, (_, k) => ({ ownerIndex: nextOwner + k, heirIndex: nextHeir + k }));
  heir.shards.push(...added);
  plan.total = (BigInt(plan.total) + BigInt(plan.denomination) * BigInt(count)).toString();
  recomputeBps(plan);
  savePlan(planPath(c), plan);
  c.out.line(`Added ${count} shard(s) for ${heir.id}. Each is ${plan.denomination} stroops; next: heir accepts, \`invite collect --yes\`, then \`fund --yes\`.`);
  const link = await openInvite(c, plan, { heir: heir.id, kind: "add", ownerIndexes: added.map((s) => s.ownerIndex), startIndex: nextHeir, ttlHours: num(p.flags, "ttl-hours", 72) });
  c.out.result({ ok: true, heir: heir.id, added: count, link, note: str(p.flags, "note") });
}
