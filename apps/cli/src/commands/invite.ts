import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex } from "@noble/hashes/utils.js";
import { acceptInvite, createInvite, generateSeed, inviteToLink, openInviteResponse, parseInvite } from "@heirline/core";
import { provisionShards } from "@heirline/relayer";
import { CliError, need, num, str, type Parsed } from "../args.js";
import { keyPath, keypair, loadRoleSeed, passphrase, planPath, type Ctx } from "../ctx.js";
import { saveSeed } from "../keystore.js";
import { loadPlan, savePlan } from "../plan-state.js";
import { existsSync } from "node:fs";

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

/** Owner: `invite --heir alice` creates a single-use, expiring link for that heir and registers it at the relayer. */
export async function inviteCreate(c: Ctx, p: Parsed) {
  if (!c.relayerUrl) throw new CliError("invites need a relayer URL (--relayer); any relayer works, including your own");
  const plan = loadPlan(planPath(c));
  const heir = plan.heirs.find((h) => h.id === need(p.flags, "heir"));
  if (!heir) throw new CliError("unknown heir (names come from the plan)");
  const seed = loadRoleSeed(c, "owner");
  const token = createInvite(seed, { shards: heir.shards.length, ttlSeconds: num(p.flags, "ttl-hours", 72) * 3600, now: c.now() });
  await post(c, `${c.relayerUrl}/invite`, { id: token.id, exp: token.exp });
  heir.inviteId = token.id;
  savePlan(planPath(c), plan);
  c.out.line(`Invite for ${heir.id} (${heir.shards.length} shard(s)), valid until ${new Date(token.exp * 1000).toISOString()}, single use:`);
  c.out.line(makeLink(token, c.relayerUrl));
  c.out.line("Send this link privately. It carries no name and no key.");
  c.out.result({ ok: true, heir: heir.id, inviteId: token.id, expiresAt: token.exp, link: makeLink(token, c.relayerUrl) });
}

/** Heir: `invite accept <link>` makes a fresh key on this device and returns only commitments. No secret is printed. */
export async function inviteAccept(c: Ctx, p: Parsed) {
  const link = p.positionals[2];
  if (!link) throw new CliError("usage: invite accept <link>");
  const { token, relayerUrl } = splitLink(link);
  if (existsSync(keyPath(c, "heir"))) throw new CliError(`a heir key already exists at ${keyPath(c, "heir")}; use another --home for a second heir`);
  const seed = generateSeed();
  c.out.guard(seed);
  const { response, seed: used } = await acceptInvite(token, { now: c.now(), seed });
  await post(c, `${relayerUrl}/invite/${token.id}/response`, { sealed: response });
  saveSeed(keyPath(c, "heir"), used, passphrase(c));
  c.out.line(`Accepted. ${token.shards} commitment(s) sent to the owner; your keys stay on this device.`);
  c.out.line("Now write down your 24 recovery words: `keys backup --role heir`.");
  c.out.result({ ok: true, shards: token.shards });
}

/** Owner: `invite collect` reads accepted responses and, with --yes, creates the empty shards from the commitments. */
export async function inviteCollect(c: Ctx, p: Parsed) {
  if (!c.relayerUrl && !c.submitter) throw new CliError("no relayer or fee payer configured");
  const plan = loadPlan(planPath(c));
  const seed = loadRoleSeed(c, "owner");
  let collected = 0;
  for (const h of plan.heirs) {
    if (!h.inviteId || h.shards.every((s) => s.commitmentHex)) continue;
    const r = await c.fetch(`${c.relayerUrl}/invite/${h.inviteId}`);
    const j = (await r.json()) as { state?: string; sealed?: never };
    if (j.state !== "accepted") {
      c.out.line(`${h.id}: waiting for the heir to accept`);
      continue;
    }
    const resp = await openInviteResponse(j.sealed!, seed, h.inviteId);
    if (resp.commitments.length !== h.shards.length) throw new CliError(`${h.id}: heir returned ${resp.commitments.length} commitments, expected ${h.shards.length}`);
    for (const s of h.shards) s.commitmentHex = resp.commitments[s.heirIndex].heirCommit;
    collected++;
    c.out.line(`${h.id}: ${resp.commitments.length} commitment(s) received`);
  }
  savePlan(planPath(c), plan);

  const todo = plan.heirs.flatMap((h) => h.shards.filter((s) => s.commitmentHex && !s.address).map((s) => ({ h, s })));
  let created = 0;
  if (todo.length && p.flags.yes === true) {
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
  c.out.result({ ok: true, collected, created, pending: todo.length - created });
}

