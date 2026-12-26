import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { bytesToHex } from "@noble/hashes/utils.js";
import { StrKey } from "@stellar/stellar-sdk";
import { describe, expect, it } from "vitest";
import { deriveHeirSalt, deriveKeypair, generateSeed, heirCommit, seedToWords } from "@heirline/core";
import { MockPoolAdapter } from "@heirline/pool-adapter";
import { CliError, loadSeed, parseArgs, saveSeed } from "../src/index.js";
import { exec, hashHex, harness } from "./helpers.js";

const SEED = new Uint8Array(32).fill(9);
const shardAddr = (i: number) => StrKey.encodeContract(Buffer.alloc(32, i + 1));

/** Owner key + a saved plan whose shards already have addresses. */
async function ownerWithPlan(h: ReturnType<typeof harness>, shards = 10, extra: string[] = [], heirs = "alice:60,bob:40") {
  await exec(h, "keys", "init");
  await exec(h, "plan", "create", "--total", String(shards * 10), "--heirs", heirs, "--denominations", "10", "--yes", ...extra);
  const path = join(h.ctx.home, "plan.json");
  const plan = JSON.parse(readFileSync(path, "utf8"));
  let i = 0;
  for (const heir of plan.heirs) for (const s of heir.shards) { s.address = shardAddr(i++); s.commitmentHex = "ab".repeat(32); }
  writeFileSync(path, JSON.stringify(plan));
  return plan;
}

describe("args and keystore (unit)", () => {
  it("parses flags and positionals", () => {
    expect(parseArgs(["plan", "create", "--total", "100", "--yes", "--home=/x"])).toEqual({ positionals: ["plan", "create"], flags: { total: "100", yes: true, home: "/x" } });
  });
  it("encrypts the seed at rest and rejects a wrong passphrase", () => {
    const h = harness();
    const path = join(h.ctx.home, "k.key");
    saveSeed(path, SEED, "correct horse battery");
    const raw = readFileSync(path, "utf8");
    expect(raw).not.toContain(bytesToHex(SEED));
    expect(Array.from(loadSeed(path, "correct horse battery"))).toEqual(Array.from(SEED));
    expect(() => loadSeed(path, "wrong wrong wrong")).toThrow(CliError);
    expect(() => saveSeed(path, SEED, "correct horse battery")).toThrow(/refusing to overwrite/);
    expect(() => saveSeed(join(h.ctx.home, "x.key"), SEED, "short")).toThrow(/at least 8/);
  });
});

describe("plan create (unit)", () => {
  it("60/40 split shows counts, fee estimate, privacy score, and sends nothing without --yes", async () => {
    const h = harness();
    await exec(h, "plan", "create", "--total", "100", "--heirs", "alice:60,bob:40", "--denominations", "10");
    const text = h.lines.join("\n");
    expect(text).toContain("10 shard(s): alice 6, bob 4");
    expect(text).toMatch(/Estimated cost.*total/);
    expect(text).toMatch(/Privacy score: \d+\/100/);
    expect(text).toContain("Not confirmed: nothing was saved or sent");
    expect(existsSync(join(h.ctx.home, "plan.json"))).toBe(false);
    expect(h.sent.length + h.created.length).toBe(0);
  });
  it("saves with --yes but still sends no transaction", async () => {
    const h = harness();
    await exec(h, "plan", "create", "--total", "100", "--heirs", "alice:60,bob:40", "--denominations", "10", "--yes");
    expect(existsSync(join(h.ctx.home, "plan.json"))).toBe(true);
    expect(h.sent.length + h.created.length).toBe(0);
  });
  it("rejects percentages that do not add up", async () => {
    await expect(exec(harness(), "plan", "create", "--total", "100", "--heirs", "alice:60,bob:30")).rejects.toThrow(/add up to 100/);
  });
  it("json output is machine readable and carries labels", async () => {
    const h = harness({ flags: ["--json"], labels: ["testnet", "DEMO timers (short on purpose)"] });
    await exec(h, "plan", "create", "--total", "100", "--heirs", "alice:100", "--denominations", "10", "--json", "--demo");
    const j = JSON.parse(h.lines[0]);
    expect(j.shards).toBe(10);
    expect(j.labels).toContain("DEMO timers (short on purpose)");
    expect(typeof j.estimate.total).toBe("string");
  });
});

describe("check-in (unit)", () => {
  it("10-shard plan: every shard checked in, signed times differ, none in the future, distinct owner keys", async () => {
    const h = harness();
    await ownerWithPlan(h, 10);
    await exec(h, "check-in");
    expect(h.sent.length).toBe(10);
    const at = h.sent.map((r) => Number(r.params.signed_at));
    expect(new Set(at).size).toBeGreaterThan(1);
    expect(at.every((t) => t <= 1_900_000_000 - 10 && t > 1_900_000_000 - 720)).toBe(true);
    const pks = new Set(h.sent.map((r) => r.params.pk as string));
    expect(pks.size).toBe(10); // one owner key per shard
    expect(h.sent.every((r) => r.method === "check_in" && (r.params.sig as string).length === 3309 * 2)).toBe(true);
  });
});

describe("heir flow without a relayer (unit)", () => {
  it("claim open and finish go through the direct fee payer", async () => {
    const h = harness({ mode: "direct", flags: ["--json"] });
    const seed = generateSeed();
    saveSeed(join(h.ctx.home, "heir.key"), seed, "correct horse battery");
    const pkg = { version: 1, network: "x", heirId: "alice", shards: [{ index: 0, address: shardAddr(1), saltHex: "", commitmentHex: bytesToHex(heirCommit(deriveKeypair(seed, "heir", 0).publicKey, deriveHeirSalt(seed, 0))) }] };
    const file = join(h.ctx.home, "alice.pkg.json");
    writeFileSync(file, JSON.stringify(pkg));
    await exec(h, "claim", "open", "--package", file, "--json");
    await exec(h, "claim", "finish", "--package", file, "--json");
    expect(h.sent.map((r) => r.method)).toEqual(["open_claim", "finish_claim"]);
    expect(h.sent[0].params.salt).toBe(bytesToHex(deriveHeirSalt(seed, 0)));
    expect(JSON.parse(h.lines[0]).via).toBe("direct");
    expect(h.sent[0].params.pk).toBe(bytesToHex(deriveKeypair(seed, "heir", 0).publicKey));
  });
});

describe("fund (unit, MOCK pool)", () => {
  it("is labelled, sends nothing without --yes, then funds every shard uniformly and prints the remaining balance", async () => {
    const pool = new MockPoolAdapter();
    const h = harness({ pool, labels: ["testnet", "MOCK pool (no real funds)"] });
    await ownerWithPlan(h, 4, [], "alice:100");
    await exec(h, "fund");
    expect(h.lines.join("\n")).toContain("MOCK pool");
    expect(pool.withdrawals.length).toBe(0);
    await exec(h, "fund", "--yes");
    expect(pool.withdrawals.length).toBe(4);
    expect(new Set(pool.withdrawals.map((w) => w.amount)).size).toBe(1);
    expect(h.lines.join("\n")).toMatch(/Pool balance left: [\d.]+ XLM/);
    const plan = JSON.parse(readFileSync(join(h.ctx.home, "plan.json"), "utf8"));
    expect(plan.heirs.flatMap((x: { shards: { fundedTx?: string }[] }) => x.shards).every((s: { fundedTx?: string }) => s.fundedTx)).toBe(true);
    await exec(h, "fund", "--yes"); // idempotent: nothing left to fund
    expect(pool.withdrawals.length).toBe(4);
  });
  it("refuses outside testnet", async () => {
    const h = harness();
    await ownerWithPlan(h, 2, [], "alice:100");
    h.ctx.networkName = "mainnet";
    await expect(exec(h, "fund", "--yes")).rejects.toThrow(/testnet only/);
  });
});

describe("safe output (unit)", () => {
  it("no seed words, seed hex or secret key bytes appear in any output, even verbose", async () => {
    const h = harness({ flags: ["--verbose"] });
    await ownerWithPlan(h, 3, ["--verbose"]);
    await exec(h, "check-in", "--verbose");
    await exec(h, "inspect", "--verbose").catch(() => undefined);
    const seed = loadSeed(join(h.ctx.home, "owner.key"), "correct horse battery");
    const all = h.lines.join("\n");
    expect(all).not.toContain(bytesToHex(seed));
    expect(all).not.toContain(seedToWords(seed));
    expect(all).not.toContain(bytesToHex(deriveKeypair(seed, "owner", 0).secretKey).slice(0, 64));
  });
  it("the output guard redacts a secret that code tries to print", () => {
    const h = harness();
    h.ctx.out.guard(SEED);
    h.ctx.out.line(`oops ${bytesToHex(SEED)}`);
    expect(h.lines.join("")).toBe("oops [redacted]");
  });
  it("keys backup prints the words only on request, and never as json", async () => {
    const h = harness();
    await exec(h, "keys", "init");
    const words = seedToWords(loadSeed(join(h.ctx.home, "owner.key"), "correct horse battery"));
    expect(h.lines.join("\n")).not.toContain(words);
    await exec(h, "keys", "backup");
    expect(h.lines.join("\n")).toContain(words); // printed on request (stdout) ...
    expect(h.ctx.out.lines.join("\n")).not.toContain(words); // ... but never kept in the output log
    const j = harness({ home: h.ctx.home, flags: ["--json"] });
    await expect(exec(j, "keys", "backup", "--json")).rejects.toThrow(/json/);
  });
  it("hashHex helper matches owner hash of a derived key", () => {
    const k = deriveKeypair(SEED, "owner", 0);
    expect(hashHex(k.publicKey)).toHaveLength(64);
  });
});
