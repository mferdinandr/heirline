import { existsSync } from "node:fs";
import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex } from "@noble/hashes/utils.js";
import { acceptInvite, createInvite, generateSeed, inviteToLink, openInviteResponse, parseInvite } from "@heirline/core";
import { provisionShards } from "@heirline/relayer";
import { CliError, need, num, type Parsed } from "../args.js";
import { keyPath, keypair, loadRoleSeed, passphrase, planPath, type Ctx } from "../ctx.js";
import { loadSeed, saveSeed } from "../keystore.js";
import { loadPlan, recomputeBps, savePlan, type CliPlan, type PlanInvite } from "../plan-state.js";
import { signAndSend } from "./common.js";

const b64 = (s: string) => Buffer.from(s).toString("base64url");
const unb64 = (s: string) => Buffer.from(s, "base64url").toString("utf8");

/** Link = invite token + "." + relayer URL (both base64url). Contains no heir identity and no secret. */
export const makeLink = (token: ReturnType<typeof createInvite>, relayerUrl: string) => `${inviteToLink(token)}.${b64(relayerUrl)}`;
export function splitLink(link: string): { token: ReturnType<typeof parseInvite>; relayerUrl: string } {
  const [t, r] = link.trim().split(".");
  if (!t || !r) throw new CliError("not a Heirline invite link");
  return { token: parseInvite(t), relayerUrl: unb64(r) };
}

async function post(c: Ctx, url: string, body: unknown) {
  const r = await c.fetch(url, { method: "POST", body: JSON.stringify(body) });
  const j = (await r.json()) as Record<string, unknown>;
  if (!r.ok) throw new CliError(`${url} answered ${r.status}: ${String(j.message ?? j.error)}`);
  return j;
}

/** Register one invite for the given shards and remember it in the plan. Returns the link. */
export async function openInvite(c: Ctx, plan: CliPlan, o: { heir: string; kind: PlanInvite["kind"]; ownerIndexes: number[]; startIndex: number; from?: string; ttlHours: number }): Promise<string> {
  if (!c.relayerUrl) throw new CliError("invites need a relayer URL (--relayer); any relayer works, including your own");
  const token = createInvite(loadRoleSeed(c, "owner"), { shards: o.ownerIndexes.length, ttlSeconds: o.ttlHours * 3600, now: c.now(), startIndex: o.startIndex });
  await post(c, `${c.relayerUrl}/invite`, { id: token.id, exp: token.exp });
  (plan.invites ??= []).push({ id: token.id, heir: o.heir, kind: o.kind, startIndex: o.startIndex, ownerIndexes: o.ownerIndexes, from: o.from });
  for (const h of plan.heirs) for (const s of h.shards) if (o.ownerIndexes.includes(s.ownerIndex)) s.pending = token.id;
  savePlan(planPath(c), plan);
  c.out.line(`Invite for ${o.heir} (${o.ownerIndexes.length} shard(s), ${o.kind}), valid until ${new Date(token.exp * 1000).toISOString()}, single use:`);
  c.out.line(makeLink(token, c.relayerUrl));
  c.out.line("Send this link privately. It carries no name and no key.");
  return makeLink(token, c.relayerUrl);
}

/** Owner: `invite --heir alice` links the shards that still lack a commitment. */
export async function inviteCreate(c: Ctx, p: Parsed) {
  const plan = loadPlan(planPath(c));
  const heir = plan.heirs.find((h) => h.id === need(p.flags, "heir"));
  if (!heir) throw new CliError("unknown heir (names come from the plan)");
  const open = heir.shards.filter((s) => !s.commitmentHex && !s.pending);
  if (open.length === 0) throw new CliError(`${heir.id} has no shard waiting for an invite`);
  const link = await openInvite(c, plan, { heir: heir.id, kind: "initial", ownerIndexes: open.map((s) => s.ownerIndex), startIndex: Math.min(...open.map((s) => s.heirIndex)), ttlHours: num(p.flags, "ttl-hours", 72) });
  c.out.result({ ok: true, heir: heir.id, link });
}

/** Heir: `invite accept <link>` makes a key on this device (or reuses the existing seed for later shards) and returns only commitments. */
export async function inviteAccept(c: Ctx, p: Parsed) {
  const link = p.positionals[2];
  if (!link) throw new CliError("usage: invite accept <link>");
  const { token, relayerUrl } = splitLink(link);
  const exists = existsSync(keyPath(c, "heir"));
  if (exists && !token.startIndex) throw new CliError(`a heir key already exists at ${keyPath(c, "heir")}; use another --home for a second heir`);
  const seed = exists ? loadSeed(keyPath(c, "heir"), passphrase(c)) : generateSeed();
  c.out.guard(seed);
  const { response } = await acceptInvite(token, { now: c.now(), seed });
  await post(c, `${relayerUrl}/invite/${token.id}/response`, { sealed: response });
  if (!exists) {
    saveSeed(keyPath(c, "heir"), seed, passphrase(c));
    c.out.line("Now write down your 24 recovery words: `keys backup --role heir`.");
  }
  c.out.line(`Accepted. ${token.shards} commitment(s) sent to the owner; your keys stay on this device.`);
  c.out.result({ ok: true, shards: token.shards });
}

/** Owner: `invite collect` reads accepted responses; with --yes it creates new shards and applies heir changes on live shards. */
export async function inviteCollect(c: Ctx, p: Parsed) {
  const plan = loadPlan(planPath(c));
  const seed = loadRoleSeed(c, "owner");
  const yes = p.flags.yes === true;
  const find = (ownerIndex: number) => plan.heirs.flatMap((h) => h.shards.map((s) => ({ h, s }))).find((x) => x.s.ownerIndex === ownerIndex)!;
  let collected = 0;
  let changed = 0;
  for (const inv of plan.invites ?? []) {
    if (inv.applied) continue;
    const r = await c.fetch(`${c.relayerUrl}/invite/${inv.id}`);
    const j = (await r.json()) as { state?: string; sealed?: never };
    if (j.state !== "accepted") {
      c.out.line(`${inv.heir}: waiting for the heir to accept (${inv.kind})`);
      continue;
    }
    const resp = await openInviteResponse(j.sealed!, seed, inv.id);
    if (resp.commitments.length !== inv.ownerIndexes.length) throw new CliError(`${inv.heir}: heir returned ${resp.commitments.length} commitments, expected ${inv.ownerIndexes.length}`);
    collected++;
    c.out.line(`${inv.heir}: ${resp.commitments.length} commitment(s) received`);
    if (inv.kind !== "reassign") {
      inv.ownerIndexes.forEach((oi, k) => {
        const { s } = find(oi);
        s.commitmentHex = resp.commitments[k].heirCommit;
        s.heirIndex = resp.commitments[k].index;
        delete s.pending;
      });
      inv.applied = true;
      continue;
    }
    if (!yes) {
      c.out.line(`  ${inv.ownerIndexes.length} shard(s) will move from ${inv.from} to ${inv.heir}. Re-run with --yes to send the set_heir transactions (no funds move).`);
      continue;
    }
    for (const [k, oi] of inv.ownerIndexes.entries()) {
      const { h: from, s } = find(oi);
      const commitment = resp.commitments[k];
      const tx = await signAndSend(c, { method: "set_heir", vault: s.address!, key: keypair(c, seed, "owner", oi), params: () => ({ heir_commit: commitment.heirCommit }) });
      from.shards = from.shards.filter((x) => x !== s);
      let to = plan.heirs.find((x) => x.id === inv.heir);
      if (!to) plan.heirs.push((to = { id: inv.heir, bps: 0, shards: [] }));
      const { pending: _pending, ...moved } = s;
      void _pending;
      to.shards.push({ ...moved, heirIndex: commitment.index, commitmentHex: commitment.heirCommit });
      changed++;
      c.out.line(`shard ${oi}: heir changed ${from.id} -> ${inv.heir}. tx ${tx}`);
    }
    inv.applied = true;
    recomputeBps(plan);
  }
  savePlan(planPath(c), plan);

  const todo = plan.heirs.flatMap((h) => h.shards.filter((s) => s.commitmentHex && !s.address).map((s) => ({ h, s })));
  let created = 0;
  if (todo.length && yes) {
    const res = await provisionShards({
      relayerUrl: c.relayerUrl ?? "",
      period: plan.period,
      grace: plan.grace,
      windowSeconds: num(p.flags, "window-seconds", plan.demo ? 6 : 3600),
      commitments: todo.map(({ s }) => ({ index: s.ownerIndex, heirCommit: s.commitmentHex!, ownerHash: bytesToHex(sha256(keypair(c, seed, "owner", s.ownerIndex).publicKey)) })),
      create: (q) => c.submitter.createShard(q),
      sleep: c.sleep,
      now: () => c.now() * 1000,
      rng: c.rng,
    });
    for (const r of res) {
      const hit = todo.find(({ s }) => s.ownerIndex === r.index)!;
      hit.s.address = r.shard;
      hit.s.createTx = r.txHash;
      created++;
      c.out.line(`${hit.h.id}: shard ${r.index} created at ${r.shard}`);
    }
    savePlan(planPath(c), plan);
  } else if (todo.length) c.out.line(`${todo.length} shard(s) ready to create. Re-run with --yes to create them (costs fees).`);
  c.out.result({ ok: true, collected, created, changed, pending: todo.length - created });
}
