// Testnet end to end for plan changes and recovery, DEMO timers (60s/40s), real SPP pool and factory.
// Needs RUN_TESTNET=1, RELAYER_SECRET, DIRECT_SECRET, FACTORY_ID, spp account aliases heirline-dev / heirline-relayer.
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { AddressInfo } from "node:net";
import { bytesToHex } from "@noble/hashes/utils.js";
import { Address, Keypair } from "@stellar/stellar-sdk";
import { describe, expect, it } from "vitest";
import { deriveHeirSalt, deriveKeypair, heirCommit, seedToWords } from "@heirline/core";
import { Chain, createRelayer } from "@heirline/relayer";
import { parseArgs } from "../src/args.js";
import { loadSeed } from "../src/keystore.js";
import { buildCtx } from "../src/main.js";
import { run } from "../src/run.js";

const NATIVE = "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC";
const PASS = "Test SDF Network ; September 2015";
const PW = "e2e test passphrase";
const sleep = (s: number) => new Promise((r) => setTimeout(r, s * 1000));
const XLM1 = 10_000_000n;

describe.skipIf(process.env.RUN_TESTNET !== "1")("plan changes and recovery on testnet (DEMO timers)", () => {
  it("heir change, split change, add shards, owner and heir recovery, scan", async () => {
    const mk = (n: string) => mkdtempSync(join(tmpdir(), `hl-${n}-`));
    const owner = mk("owner");
    const alice = mk("alice");
    const carol = mk("carol");
    const base = { HEIRLINE_PASSPHRASE: PW, HEIRLINE_SPP_ACCOUNT: "heirline-dev", HEIRLINE_SPP_SIGN_AS: "heirline-relayer", HEIRLINE_FACTORY: process.env.FACTORY_ID };
    const chain = new Chain("https://soroban-testnet.stellar.org", PASS, Keypair.fromSecret(process.env.RELAYER_SECRET!));
    const { server } = createRelayer({ chain, factory: process.env.FACTORY_ID, network: "testnet" });
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
    const O = { HEIRLINE_RELAYER: `http://127.0.0.1:${(server.address() as AddressInfo).port}` };
    const D = { HEIRLINE_FEE_PAYER_SECRET: process.env.DIRECT_SECRET };
    const log: string[] = [];
    const cli = async (home: string, env: Record<string, string | undefined>, ...argv: string[]) => {
      const p = parseArgs([...argv, "--home", home]);
      const ctx = buildCtx(p, { ...base, ...env });
      await run(ctx, p);
      log.push(...ctx.out.lines);
      return ctx.out.lines.join("\n");
    };
    const lastLink = (s: string) => s.split("\n").find((l) => l.length > 100 && !l.includes(" "))!;
    const plan = () => JSON.parse(readFileSync(join(owner, "plan.json"), "utf8")) as { heirs: { id: string; shards: { ownerIndex: number; heirIndex: number; address: string; commitmentHex: string }[] }[] };
    const balance = async (a: string) => chain.read(NATIVE, "balance", [new Address(a).toScVal()]);

    // --- setup: 3 shards for alice, created and funded through the pool
    await cli(owner, O, "keys", "init");
    await cli(owner, O, "plan", "create", "--total", "3", "--heirs", "alice:100", "--denominations", "1", "--demo", "--yes");
    await cli(alice, O, "invite", "accept", lastLink(await cli(owner, O, "invite", "--heir", "alice")));
    await cli(owner, O, "invite", "collect", "--yes");
    await cli(owner, O, "package", "export", "--heir", "alice", "--out", join(alice, "alice.pkg.json"));
    await cli(owner, O, "fund", "--yes");
    const first = plan().heirs[0].shards;
    for (const s of first) expect(await balance(s.address)).toBe(XLM1);

    // --- heir change: 1 shard alice -> carol (new heir). Balance unchanged, old heir blocked.
    await cli(carol, O, "invite", "accept", lastLink(await cli(owner, O, "heir", "change", "--from", "alice", "--to", "carol", "--count", "1")));
    await cli(owner, O, "invite", "collect", "--yes");
    const carolSeed = loadSeed(join(carol, "heir.key"), PW);
    const moved = plan().heirs.find((h) => h.id === "carol")!.shards[0];
    const st = await chain.readState(moved.address);
    expect(bytesToHex(st.heir_commit)).toBe(bytesToHex(heirCommit(deriveKeypair(carolSeed, "heir", 0).publicKey, deriveHeirSalt(carolSeed, 0))));
    expect(await balance(moved.address)).toBe(XLM1);
    const blocked = await cli(alice, D, "claim", "open", "--package", join(alice, "alice.pkg.json"), "--shard", moved.address);
    expect(blocked).toContain("Error(Contract, #6)"); // NotHeir

    // --- split change: the remaining 2 shards alice -> carol (carol's seed continues at index 1)
    await cli(carol, O, "invite", "accept", lastLink(await cli(owner, O, "split", "change", "--from", "alice", "--to", "carol", "--count", "2")));
    await cli(owner, O, "invite", "collect", "--yes");
    expect(plan().heirs.map((h) => [h.id, h.shards.length])).toEqual([["carol", 3]]);
    for (const s of first) expect(await balance(s.address)).toBe(XLM1); // no funds moved

    // --- add shards: 1 more for carol, created and funded; earlier shards untouched
    await cli(carol, O, "invite", "accept", lastLink(await cli(owner, O, "shards", "add", "--heir", "carol", "--count", "1")));
    await cli(owner, O, "invite", "collect", "--yes");
    await cli(owner, O, "fund", "--yes");
    const all = plan().heirs[0].shards;
    expect(all.length).toBe(4);
    for (const s of all) expect(await balance(s.address)).toBe(XLM1);
    expect(new Set(all.slice(0, 3).map((s) => s.address)).size).toBe(3);

    // --- owner recovery: wipe key and plan, restore from the 24 words, check in on every shard
    const ownerWords = join(owner, "words.txt");
    writeFileSync(ownerWords, seedToWords(loadSeed(join(owner, "owner.key"), PW)));
    rmSync(join(owner, "owner.key"));
    rmSync(join(owner, "plan.json"));
    const rec = await cli(owner, O, "recover", "--role", "owner", "--words-file", ownerWords);
    expect(rec).toContain("Found 4 shard(s)");
    const ci = await cli(owner, O, "check-in");
    expect((ci.match(/checked in/g) ?? []).length).toBe(4);

    // --- scan isolation: alice (all shards moved away) finds nothing, carol finds all 4
    const aliceScan = await cli(alice, O, "scan", "--role", "heir");
    expect(aliceScan).toContain("No shard matches");
    const carolWords = join(carol, "words.txt");
    writeFileSync(carolWords, seedToWords(carolSeed));

    // --- heir recovery: wipe carol's device, restore, open a claim after the period
    rmSync(join(carol, "heir.key"));
    const hr = await cli(carol, O, "recover", "--role", "heir", "--words-file", carolWords);
    expect(hr).toContain("Found 4 shard(s)");
    await sleep(65);
    const opened = await cli(carol, D, "claim", "open", "--package", join(carol, "recovered.pkg.json"));
    expect((opened.match(/claim opened/g) ?? []).length).toBe(4);
    console.log(log.join("\n"));
    server.close();
  }, 2_400_000);
});
