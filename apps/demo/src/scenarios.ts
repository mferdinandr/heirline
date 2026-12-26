import { readFileSync } from "node:fs";
import { join } from "node:path";
import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex } from "@noble/hashes/utils.js";
import { verifyShards, type PlanV1 } from "@heirline/core";
import type { Scenario, Shared, Who, World } from "./world.js";

const WALLET = /\bG[A-Z2-7]{55}\b/;
const hex = (b: Uint8Array) => bytesToHex(b);
export function check(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}
/** The command must fail with a contract error containing `code`. Claim commands report per-shard errors in their output instead of throwing, so both are checked. */
async function mustFail(p: Promise<string>, code: string | string[], what: string) {
  let text: string;
  try { text = await p; } catch (e) { text = (e as Error).message; }
  check([code].flat().some((c) => text.includes(c)) && !/claim opened|moved to your key|spent from/.test(text), `${what}: expected ${code}, got: ${text}`);
}
/** Public RPC reads can trail a just-confirmed transaction by a few seconds, so poll before calling a check failed. */
async function eventually(cond: () => Promise<boolean>, msg: string, ms = 30_000) {
  const end = Date.now() + ms;
  for (;;) {
    if (await cond()) return;
    if (Date.now() > end) throw new Error(msg);
    await new Promise((r) => setTimeout(r, 1500));
  }
}
const pkg = (w: World, who: Who) => join(w.home(who), `${who}.pkg.json`);
const planOf = (w: World) => JSON.parse(readFileSync(join(w.home("owner"), "plan.json"), "utf8")) as { heirs: { id: string; shards: { address: string; heirIndex: number }[] }[] };
const linkOf = (out: string) => out.split("\n").find((l) => l.length > 100 && !l.includes(" "))!;

export const SCENARIOS: Scenario[] = [
  {
    id: 1, name: "Fund shards through the pool",
    async run(w, s) {
      await w.cli("owner", "keys", "init");
      await w.cli("owner", "plan", "create", "--total", "4", "--heirs", "alice:50,bob:50", "--denominations", "1", "--demo", "--yes");
      for (const h of ["alice", "bob"] as const) {
        await w.cli(h, "invite", "accept", linkOf(await w.cli("owner", "invite", "--heir", h)));
      }
      await w.cli("owner", "invite", "collect", "--yes");
      const out = await w.cli("owner", "fund", "--yes");
      check(/pool/i.test(out), "fund output does not mention the pool");
      const plan = planOf(w);
      s.shards = { alice: plan.heirs.find((h) => h.id === "alice")!.shards.map((x) => x.address), bob: plan.heirs.find((h) => h.id === "bob")!.shards.map((x) => x.address) };
      for (const a of [...s.shards.alice, ...s.shards.bob]) check((await w.balance(a)) === 10_000_000n, `shard ${a} does not hold 1 XLM`);
      check(s.shards.alice.length === 2 && s.shards.bob.length === 2, "expected 2 shards per heir");
      for (const a of [...s.shards.alice, ...s.shards.bob]) s.ownerHashAtStart[a] = hex((await w.state(a)).owner_hash);
      await w.cli("owner", "check-in");
      await w.cli("owner", "package", "export", "--heir", "alice", "--out", pkg(w, "alice"));
      await w.cli("owner", "package", "export", "--heir", "bob", "--out", pkg(w, "bob"));
    },
  },
  {
    id: 2, name: "The trail stops at the pool",
    async run(w, s) {
      const out = await w.cli("owner", "inspect");
      check(!WALLET.test(out), "inspect output names a wallet address");
      for (const a of [...s.shards.alice, ...s.shards.bob]) {
        check(!WALLET.test(JSON.stringify(stringify(await w.state(a)))), "shard state holds a wallet address");
      }
      w.note("Checked: nothing a shard stores or the CLI prints names the owner wallet. Following funds on a public explorer is a manual step (the pool is testnet-only and unaudited).");
    },
  },
  {
    id: 3, name: "On-chain state shows no heirs or shares",
    async run(w, s) {
      const all = [...s.shards.alice, ...s.shards.bob];
      for (const a of all) {
        const text = JSON.stringify(stringify(await w.state(a)));
        check(!/alice|bob|percent|bps/i.test(text.replace(/[0-9a-f]{64}/g, "")), `state of ${a} leaks a name or share`);
      }
      const mine = new Set(all.map((a) => hex(sha256(new TextEncoder().encode(a)))));
      check(mine.size === all.length, "shards are not distinct");
    },
  },
  {
    id: 4, name: "A claim is opened, then cancelled by the owner",
    async run(w, s) {
      await w.advance(65); // DEMO period is 60 s
      await w.cli("alice", "claim", "open", "--package", pkg(w, "alice"));
      for (const a of s.shards.alice) check((await w.state(a)).claim_opened_at != null, "claim did not open");
      await w.cli("owner", "check-in");
      for (const a of s.shards.alice) check((await w.state(a)).claim_opened_at == null, "owner check-in did not cancel the claim");
    },
  },
  {
    id: 5, name: "Finishing early is rejected",
    async run(w, s) {
      await w.advance(65);
      await w.cli("alice", "claim", "open", "--package", pkg(w, "alice"));
      await mustFail(w.cli("alice", "claim", "finish", "--package", pkg(w, "alice")), "#7", "finish inside the grace period");
      for (const a of s.shards.alice) check(hex((await w.state(a)).owner_hash) === s.ownerHashAtStart[a], "control moved too early");
    },
  },
  {
    id: 6, name: "An heir with no account claims",
    async run(w, s) {
      await w.advance(45); // DEMO grace is 40 s
      await w.cli("alice", "claim", "finish", "--package", pkg(w, "alice"));
      for (const a of s.shards.alice) check(hex((await w.state(a)).owner_hash) !== s.ownerHashAtStart[a], "control did not move to the heir key");
      w.note("The heir's device holds no wallet and no XLM: the fee was paid by the relayer or a separate test fee payer.");
    },
  },
  {
    id: 7, name: "One heir failing does not block the others",
    async run(w, s) {
      // bob tries to finish a claim he never opened: the vault refuses (NoClaim #8), and alice's takeover stands
      await mustFail(w.cli("bob", "claim", "finish", "--package", pkg(w, "bob")), "#8", "bob finishing without a claim");
      for (const a of s.shards.bob) check(hex((await w.state(a)).owner_hash) === s.ownerHashAtStart[a], "bob's shard changed");
      for (const a of s.shards.alice) check(hex((await w.state(a)).owner_hash) !== s.ownerHashAtStart[a], "alice's result was undone");
    },
  },
  {
    id: 8, name: "The heir spends with an ML-DSA signature",
    async run(w, s) {
      const shard = s.shards.alice[0];
      const to = w.destination();
      const before = await w.balance(to);
      await w.cli("alice", "spend", "--as", "heir", "--package", pkg(w, "alice"), "--shard", shard, "--token", w.nativeToken, "--to", to, "--amount", "5000000");
      await eventually(async () => (await w.balance(shard)) === 5_000_000n, "shard balance did not drop by 0.5 XLM");
      await eventually(async () => (await w.balance(to)) - before === 5_000_000n, "destination did not receive 0.5 XLM");
      await mustFail(w.cli("owner", "spend", "--shard", shard, "--token", w.nativeToken, "--to", to, "--amount", "1"), ["#1", "does not match the vault owner"], "former owner spending"); // the contract says #1; the relayer pre-check says the second
      if (w.mode === "offline") w.note("MOCK: the offline chain does not verify ML-DSA signatures. They are verified on-chain in `make demo` and in the testnet evidence.");
    },
  },
  {
    id: 9, name: "A notary verifies the plan",
    async run(w, s) {
      const file = join(w.home("owner"), "notary-view.json");
      await w.cli("owner", "package", "export", "--notary", "--out", file);
      const view = JSON.parse(readFileSync(file, "utf8")) as PlanV1;
      check(!/alice|bob/.test(JSON.stringify(view)), "notary view names heirs");
      const reader = { heirCommit: async (a: string) => (await w.state(a)).heir_commit };
      // shards the heir already took over have a cleared commitment, so judge the bob shards (untouched) and expect the rest flagged
      const checks = await verifyShards(view.heirs.flatMap((h) => h.shards), reader);
      const bobs = checks.filter((c) => s.shards.bob.includes(c.address));
      check(bobs.length === 2 && bobs.every((c) => c.ok), "an untouched shard does not match the plan");
      const flagged = checks.filter((c) => !c.ok).map((c) => c.address).sort();
      check(JSON.stringify(flagged) === JSON.stringify([...s.shards.alice].sort()), "the taken-over shards should be the only ones flagged");
      w.note("Alice's two shards are flagged on purpose: her claim finished, so their commitment changed on-chain. That is what a notary should see.");
    },
  },
];

function stringify(st: unknown): unknown {
  return JSON.parse(JSON.stringify(st, (_k, v) => (typeof v === "bigint" ? v.toString() : v instanceof Uint8Array ? hex(v) : v)));
}
export const freshShared = (): Shared => ({ shards: { alice: [], bob: [] }, ownerHashAtStart: {} });
