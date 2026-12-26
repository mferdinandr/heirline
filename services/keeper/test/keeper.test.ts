import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { DAY_LEDGERS, Keeper, MemoryNotifier, WebhookNotifier, type KeeperChain, type ShardConfig, type VaultView } from "../src/index.js";

const SHARD: ShardConfig = { address: "CSHARD", label: "Shard A", contacts: { owner: ["owner@x"], guardians: ["g1@x", "g2@x"] } };
const HOUR = 3600;

function fake(view: VaultView, ttl = 40 * DAY_LEDGERS) {
  const calls: string[] = [];
  view = { ...view };
  const chain: KeeperChain = {
    view: async () => ({ ...view }),
    ttlLedgers: async () => ttl,
    refresh: async (s) => (calls.push(`refresh:${s}`), "txhash"),
  };
  return { chain, calls, view };
}
const mk = (chain: KeeperChain, now: { t: number }, over: Partial<ConstructorParameters<typeof Keeper>[0]> = {}) => {
  const notifier = new MemoryNotifier();
  const keeper = new Keeper({ chain, notifier, now: () => now.t, leadSeconds: 72 * HOUR, refreshBelowLedgers: 12 * DAY_LEDGERS, ...over });
  return { keeper, notifier };
};

describe("reminders (unit, fake clock)", () => {
  const view = { last_seen: 1_000_000, period: 30 * 86_400, claim_opened_at: null };
  it("no reminder far from the due time", async () => {
    const f = fake(view);
    const { keeper, notifier } = mk(f.chain, { t: 1_000_000 + 10 * 86_400 });
    await keeper.runOnce([SHARD]);
    expect(notifier.sent).toEqual([]);
  });
  it("one reminder inside the lead time, none the second time", async () => {
    const f = fake(view);
    const now = { t: 1_000_000 + 30 * 86_400 - 48 * HOUR };
    const { keeper, notifier } = mk(f.chain, now);
    await keeper.runOnce([SHARD]);
    now.t += 6 * HOUR;
    await keeper.runOnce([SHARD]);
    expect(notifier.sent.length).toBe(1);
    expect(notifier.sent[0]).toMatchObject({ kind: "reminder", to: ["owner@x"], dueAt: 1_000_000 + 30 * 86_400 });
  });
  it("a new check-in starts a new window and can remind again", async () => {
    const f = fake(view);
    const now = { t: 1_000_000 + 30 * 86_400 - 48 * HOUR };
    const { keeper, notifier } = mk(f.chain, now);
    await keeper.runOnce([SHARD]);
    f.view.last_seen = now.t; // owner checked in
    now.t += 29 * 86_400;
    await keeper.runOnce([SHARD]);
    expect(notifier.sent.length).toBe(2);
  });
  it("overdue alert goes to the owner once", async () => {
    const f = fake(view);
    const now = { t: 1_000_000 + 31 * 86_400 };
    const { keeper, notifier } = mk(f.chain, now);
    await keeper.runOnce([SHARD]);
    await keeper.runOnce([SHARD]);
    expect(notifier.sent.map((a) => a.kind)).toEqual(["overdue"]);
  });
  it("dedup survives a restart through the state file", async () => {
    const stateFile = join(mkdtempSync(join(tmpdir(), "keeper-")), "s.json");
    const f = fake(view);
    const now = { t: 1_000_000 + 30 * 86_400 - HOUR };
    await mk(f.chain, now, { stateFile }).keeper.runOnce([SHARD]);
    const second = mk(f.chain, now, { stateFile });
    await second.keeper.runOnce([SHARD]);
    expect(second.notifier.sent.length).toBe(0);
  });
});

describe("claim alert (unit)", () => {
  it("alerts owner and guardians once per opened claim", async () => {
    const f = fake({ last_seen: 1_000_000, period: 100, claim_opened_at: 1_000_200 });
    const { keeper, notifier } = mk(f.chain, { t: 1_000_300 });
    await keeper.runOnce([SHARD]);
    await keeper.runOnce([SHARD]);
    expect(notifier.sent.length).toBe(1);
    expect(notifier.sent[0]).toMatchObject({ kind: "claim_opened", to: ["owner@x", "g1@x", "g2@x"] });
  });
});

describe("refresh (unit)", () => {
  const view = { last_seen: 1_000_000, period: 30 * 86_400, claim_opened_at: null };
  it("refreshes only below the threshold, and only calls refresh", async () => {
    const low = fake(view, 5 * DAY_LEDGERS);
    await mk(low.chain, { t: 1_000_100 }).keeper.runOnce([SHARD]);
    expect(low.calls).toEqual(["refresh:CSHARD"]);
    const high = fake(view, 40 * DAY_LEDGERS);
    await mk(high.chain, { t: 1_000_100 }).keeper.runOnce([SHARD]);
    expect(high.calls).toEqual([]);
  });
  it("KeeperChain exposes no other write", () => {
    const f = fake(view);
    expect(Object.keys(f.chain).sort()).toEqual(["refresh", "ttlLedgers", "view"]);
  });
  it("one failing shard does not stop the others", async () => {
    const chain: KeeperChain = {
      view: async (s) => (s === "BAD" ? Promise.reject(new Error("rpc down")) : { ...view }),
      ttlLedgers: async () => DAY_LEDGERS,
      refresh: async (s) => "tx-" + s,
    };
    const r = await mk(chain, { t: 1_000_100 }).keeper.runOnce([{ ...SHARD, address: "BAD" }, SHARD]);
    expect(r.errors.map((e) => e.shard)).toEqual(["BAD"]);
    expect(r.refreshed.map((x) => x.shard)).toEqual(["CSHARD"]);
  });
});

describe("dry run (unit)", () => {
  it("sends no notification and no transaction", async () => {
    const view = { last_seen: 1_000_000, period: 100, claim_opened_at: 1_000_050 };
    const f = fake(view, DAY_LEDGERS);
    const lines: string[] = [];
    const { keeper, notifier } = mk(f.chain, { t: 1_000_100 }, { dryRun: true, log: (s) => lines.push(s) });
    const r = await keeper.runOnce([SHARD]);
    expect(notifier.sent).toEqual([]);
    expect(f.calls).toEqual([]);
    expect(lines.some((l) => l.includes("dry-run"))).toBe(true);
    expect(r.alerts.length).toBe(1);
  });
  it("dry run does not consume the alert window", async () => {
    const f = fake({ last_seen: 1, period: 100, claim_opened_at: 50 });
    const now = { t: 200 };
    const dry = mk(f.chain, now, { dryRun: true });
    await dry.keeper.runOnce([SHARD]);
    const real = mk(f.chain, now);
    await real.keeper.runOnce([SHARD]);
    expect(real.notifier.sent.length).toBe(1);
  });
});

describe("webhook notifier (unit)", () => {
  it("posts the alert as json and fails loudly on errors", async () => {
    let body = "";
    const ok = new WebhookNotifier("http://hook", (async (_u: string, i: { body: string }) => ((body = i.body), new Response("", { status: 200 }))) as unknown as typeof fetch);
    await ok.send({ kind: "reminder", shard: "C", to: ["a"], message: "m" });
    expect(JSON.parse(body).kind).toBe("reminder");
    const bad = new WebhookNotifier("http://hook", (async () => new Response("", { status: 500 })) as unknown as typeof fetch);
    await expect(bad.send({ kind: "reminder", shard: "C", to: [], message: "m" })).rejects.toThrow();
  });
});
