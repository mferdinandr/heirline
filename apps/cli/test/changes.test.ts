import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { AddressInfo } from "node:net";
import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex } from "@noble/hashes/utils.js";
import { Keypair, StrKey } from "@stellar/stellar-sdk";
import { describe, expect, it } from "vitest";
import { deriveHeirSalt, deriveKeypair, heirCommit, seedToWords } from "@heirline/core";
import { MockPoolAdapter } from "@heirline/pool-adapter";
import { Chain, createRelayer, type VaultState } from "@heirline/relayer";
import { loadSeed } from "../src/index.js";
import { exec, harness, NOW, tmpHome, type Harness } from "./helpers.js";

const PW = "correct horse battery";
const link = (h: Harness) => [...h.lines].reverse().find((l) => l.length > 100 && !l.includes(" "))!;
const readPlan = (h: Harness) => JSON.parse(readFileSync(join(h.ctx.home, "plan.json"), "utf8")) as { heirs: { id: string; bps: number; shards: { ownerIndex: number; heirIndex: number; address?: string; commitmentHex?: string; fundedTx?: string }[] }[] };

async function relayerUrl() {
  const chain = { passphrase: "x", payerAddress: Keypair.random().publicKey() } as unknown as Chain;
  const { server } = createRelayer({ chain, network: "testnet", now: () => NOW * 1000 });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  return { url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, server };
}

/** Owner with a plan of `n` shards for alice, alice accepted, shards "created". */
async function setup(n: number, url: string, pool = new MockPoolAdapter()) {
  const owner = harness({ relayerUrl: url, pool });
  await exec(owner, "keys", "init");
  await exec(owner, "plan", "create", "--total", String(n * 10), "--heirs", "alice:100", "--denominations", "10", "--yes");
  await exec(owner, "invite", "--heir", "alice");
  const alice = harness({ home: tmpHome(), relayerUrl: url });
  await exec(alice, "invite", "accept", link(owner));
  await exec(owner, "invite", "collect", "--yes");
  return { owner, alice };
}

describe("heir change (unit)", () => {
  it("swaps the commitment on every shard with an owner-signed set_heir, and moves no funds", async () => {
    const { url, server } = await relayerUrl();
    const { owner } = await setup(2, url);
    await exec(owner, "heir", "change", "--from", "alice", "--to", "carol");
    const carol = harness({ home: tmpHome(), relayerUrl: url });
    await exec(carol, "invite", "accept", link(owner));
    owner.sent.length = 0;
    await exec(owner, "invite", "collect");
    expect(owner.sent.length).toBe(0); // no --yes, nothing sent
    await exec(owner, "invite", "collect", "--yes");
    expect(owner.sent.map((r) => r.method)).toEqual(["set_heir", "set_heir"]);
    const carolSeed = loadSeed(join(carol.ctx.home, "heir.key"), PW);
    const ownerSeed = loadSeed(join(owner.ctx.home, "owner.key"), PW);
    const plan = readPlan(owner);
    expect(plan.heirs.map((h) => h.id)).toEqual(["carol"]); // alice has no shard left
    expect(plan.heirs[0].bps).toBe(10_000);
    for (const s of plan.heirs[0].shards) {
      const want = bytesToHex(heirCommit(deriveKeypair(carolSeed, "heir", s.heirIndex).publicKey, deriveHeirSalt(carolSeed, s.heirIndex)));
      expect(s.commitmentHex).toBe(want);
      const req = owner.sent.find((r) => r.vault === s.address)!;
      expect(req.params.heir_commit).toBe(want);
      expect(req.params.pk).toBe(bytesToHex(deriveKeypair(ownerSeed, "owner", s.ownerIndex).publicKey)); // owner key signs
    }
    server.close();
  });
});

describe("split change (unit)", () => {
  it("moves 2 of 3 shards from alice to an existing heir bob using bob's next key indexes", async () => {
    const { url, server } = await relayerUrl();
    const { owner } = await setup(3, url);
    // bob joins first as a new heir holding 1 shard taken from alice
    await exec(owner, "split", "change", "--from", "alice", "--to", "bob", "--count", "1");
    const bob = harness({ home: tmpHome(), relayerUrl: url });
    await exec(bob, "invite", "accept", link(owner));
    await exec(owner, "invite", "collect", "--yes");
    expect(readPlan(owner).heirs.map((h) => [h.id, h.shards.length])).toEqual([["alice", 2], ["bob", 1]]);
    // now 1 more from alice to bob: bob's seed is reused at index 1
    await exec(owner, "split", "change", "--from", "alice", "--to", "bob", "--count", "1");
    await exec(bob, "invite", "accept", link(owner));
    owner.sent.length = 0;
    await exec(owner, "invite", "collect", "--yes");
    const plan = readPlan(owner);
    expect(plan.heirs.map((h) => [h.id, h.shards.length])).toEqual([["alice", 1], ["bob", 2]]);
    expect(plan.heirs[1].shards.map((s) => s.heirIndex)).toEqual([0, 1]);
    expect(plan.heirs.map((h) => h.bps)).toEqual([3333, 6667]);
    expect(owner.sent.length).toBe(1);
    expect(owner.created.length).toBe(3); // no shard was re-created: only the 3 original ones
    server.close();
  });
  it("refuses to move more shards than the heir has", async () => {
    const { url, server } = await relayerUrl();
    const { owner } = await setup(2, url);
    await expect(exec(owner, "split", "change", "--from", "alice", "--to", "bob", "--count", "5")).rejects.toThrow(/movable/);
    server.close();
  });
});

describe("shards add (unit)", () => {
  it("adds shards for an existing heir, creates only the new ones, funds only the unfunded", async () => {
    const { url, server } = await relayerUrl();
    const pool = new MockPoolAdapter();
    const { owner, alice } = await setup(2, url, pool);
    await exec(owner, "fund", "--yes");
    expect(pool.withdrawals.length).toBe(2);
    await exec(owner, "shards", "add", "--heir", "alice", "--count", "2");
    await exec(alice, "invite", "accept", link(owner)); // existing seed, indexes 2 and 3
    const before = owner.created.length;
    await exec(owner, "invite", "collect", "--yes");
    expect(owner.created.length - before).toBe(2);
    await exec(owner, "fund", "--yes");
    expect(pool.withdrawals.length).toBe(4);
    const shards = readPlan(owner).heirs[0].shards;
    expect(shards.map((s) => s.heirIndex)).toEqual([0, 1, 2, 3]);
    expect(shards.every((s) => s.address && s.fundedTx)).toBe(true);
    server.close();
  });
});

describe("recover and scan (unit)", () => {
  /** A fake chain holding 3 shards: two for heir A (owner keys 0,1), one for heir B (owner key 2). */
  function chainWith(ownerSeed: Uint8Array, a: Uint8Array, b: Uint8Array) {
    const addr = (i: number) => StrKey.encodeContract(Buffer.alloc(32, i + 1));
    const hc = (seed: Uint8Array, i: number) => heirCommit(deriveKeypair(seed, "heir", i).publicKey, deriveHeirSalt(seed, i));
    const states: Record<string, VaultState> = {};
    [[0, a, 0], [1, a, 1], [2, b, 0]].forEach(([o, s, i]) => {
      states[addr(o as number)] = { nonce: 0n, last_seen: 1n, period: 60n, grace: 40n, owner_hash: sha256(deriveKeypair(ownerSeed, "owner", o as number).publicKey), heir_commit: hc(s as Uint8Array, i as number), guardian_commit: null };
    });
    return { addr, reader: { listShards: async () => Object.keys(states), readState: async (v: string) => states[v] } };
  }
  const OWNER = new Uint8Array(32).fill(1);
  const A = new Uint8Array(32).fill(2);
  const B = new Uint8Array(32).fill(3);
  const wordsFile = (h: Harness, seed: Uint8Array) => {
    const f = join(h.ctx.home, "words.txt");
    writeFileSync(f, seedToWords(seed));
    return f;
  };

  it("owner recovers from 24 words with no local files and can check in on every shard", async () => {
    const { reader } = chainWith(OWNER, A, B);
    const h = harness({ reader, env: { HEIRLINE_PASSPHRASE: PW } });
    h.ctx.factory = "CFACTORY";
    await exec(h, "recover", "--role", "owner", "--words-file", wordsFile(h, OWNER));
    expect(h.lines.join("\n")).not.toContain(seedToWords(OWNER));
    await exec(h, "check-in");
    expect(h.sent.length).toBe(3);
    expect(new Set(h.sent.map((r) => r.vault)).size).toBe(3);
  });
  it("heir recovers and finds only their own shards", async () => {
    const { reader, addr } = chainWith(OWNER, A, B);
    const h = harness({ reader });
    h.ctx.factory = "CFACTORY";
    await exec(h, "recover", "--role", "heir", "--words-file", wordsFile(h, A));
    const pkg = JSON.parse(readFileSync(join(h.ctx.home, "recovered.pkg.json"), "utf8"));
    expect(pkg.shards.map((s: { address: string }) => s.address)).toEqual([addr(0), addr(1)]);
    await exec(h, "claim", "open", "--package", join(h.ctx.home, "recovered.pkg.json"));
    expect(h.sent.map((r) => r.method)).toEqual(["open_claim", "open_claim"]);
    expect(h.sent.every((r) => [addr(0), addr(1)].includes(r.vault))).toBe(true);
  });
  it("scan returns an heir's shards and never another heir's", async () => {
    const { reader, addr } = chainWith(OWNER, A, B);
    const h = harness({ reader, flags: ["--json"] });
    h.ctx.factory = "CFACTORY";
    const f = join(h.ctx.home, "w.txt");
    writeFileSync(f, seedToWords(B));
    await exec(h, "recover", "--role", "heir", "--words-file", f, "--out", join(h.ctx.home, "b.pkg.json"), "--json");
    h.lines.length = 0;
    await exec(h, "scan", "--role", "heir", "--json");
    const j = JSON.parse(h.lines[h.lines.length - 1]);
    expect(j.shards.map((s: { address: string }) => s.address)).toEqual([addr(2)]);
  });
  it("recover refuses to overwrite an existing key", async () => {
    const { reader } = chainWith(OWNER, A, B);
    const h = harness({ reader });
    h.ctx.factory = "CFACTORY";
    await exec(h, "keys", "init", "--role", "heir");
    await expect(exec(h, "recover", "--role", "heir", "--words-file", wordsFile(h, A))).rejects.toThrow(/already exists/);
  });
});

describe("pool link warning (unit)", () => {
  it("withdrawing to the owner's own wallet needs explicit acknowledgement", async () => {
    const pool = new MockPoolAdapter();
    await pool.deposit(100_000_000n);
    const h = harness({ pool, labels: ["testnet", "MOCK pool (no real funds)"] });
    const mine = Keypair.random().publicKey();
    await expect(exec(h, "pool", "withdraw", "--to", mine, "--amount", "1", "--owner-wallets", mine)).rejects.toThrow(/nothing was sent/);
    expect(h.lines.join("\n")).toContain("links that wallet");
    expect(pool.withdrawals.length).toBe(0);
    await exec(h, "pool", "withdraw", "--to", mine, "--amount", "1", "--owner-wallets", mine, "--acknowledge-link");
    expect(pool.withdrawals.length).toBe(1);
  });
  it("a shard address needs no warning", async () => {
    const pool = new MockPoolAdapter();
    await pool.deposit(100_000_000n);
    const h = harness({ pool });
    await exec(h, "pool", "withdraw", "--to", StrKey.encodeContract(Buffer.alloc(32, 4)), "--amount", "1", "--owner-wallets", Keypair.random().publicKey());
    expect(pool.withdrawals.length).toBe(1);
  });
});

describe("heir names their own heir (unit)", () => {
  it("heir commitment matches the key and shard set-heir is signed by the heir key", async () => {
    const h = harness({ mode: "direct", flags: ["--json"] });
    const seed = new Uint8Array(32).fill(66);
    const { saveSeed } = await import("../src/index.js");
    saveSeed(join(h.ctx.home, "heir.key"), seed, PW);
    await exec(h, "heir", "commitment", "--index", "2", "--json");
    const j = JSON.parse(h.lines[h.lines.length - 1]);
    expect(j.commitment).toBe(bytesToHex(heirCommit(deriveKeypair(seed, "heir", 2).publicKey, deriveHeirSalt(seed, 2))));
    const addr = StrKey.encodeContract(Buffer.alloc(32, 9));
    const pkg = join(h.ctx.home, "p.json");
    writeFileSync(pkg, JSON.stringify({ version: 1, network: "x", heirId: "me", shards: [{ index: 2, address: addr, saltHex: "", commitmentHex: j.commitment }] }));
    await expect(exec(h, "shard", "set-heir", "--package", pkg, "--commit", "zz")).rejects.toThrow(/64 lowercase hex/);
    await exec(h, "shard", "set-heir", "--package", pkg, "--commit", "ab".repeat(32));
    expect(h.sent[0]).toMatchObject({ method: "set_heir", vault: addr });
    expect(h.sent[0].params.pk).toBe(bytesToHex(deriveKeypair(seed, "heir", 2).publicKey));
    expect(h.sent[0].params.heir_commit).toBe("ab".repeat(32));
  });
});
