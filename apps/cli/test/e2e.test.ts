// Testnet end to end, DEMO timers (period 60s, grace 40s), real SPP pool. Needs RUN_TESTNET=1, RELAYER_SECRET, DIRECT_SECRET,
// and `spp` + `stellar` aliases heirline-dev (pool owner) and heirline-relayer (pool fee payer). Test passphrase only.
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { AddressInfo } from "node:net";
import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex } from "@noble/hashes/utils.js";
import { Address, Keypair } from "@stellar/stellar-sdk";
import { describe, expect, it } from "vitest";
import { deriveKeypair } from "@heirline/core";
import { Chain, createRelayer } from "@heirline/relayer";
import { parseArgs } from "../src/args.js";
import { loadSeed } from "../src/keystore.js";
import { buildCtx } from "../src/main.js";
import { run } from "../src/run.js";

const NATIVE = "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC";
const PASS = "Test SDF Network ; September 2015";
const sleep = (s: number) => new Promise((r) => setTimeout(r, s * 1000));

describe.skipIf(process.env.RUN_TESTNET !== "1")("cli end to end on testnet (DEMO timers)", () => {
  it("plan -> invite -> shards -> fund via pool -> check-in -> claim -> spend", async () => {
    const owner = mkdtempSync(join(tmpdir(), "hl-owner-"));
    const heir = mkdtempSync(join(tmpdir(), "hl-heir-"));
    const base = { HEIRLINE_PASSPHRASE: "e2e test passphrase", HEIRLINE_SPP_ACCOUNT: "heirline-dev", HEIRLINE_SPP_SIGN_AS: "heirline-relayer", HEIRLINE_FACTORY: process.env.FACTORY_ID };
    const chain = new Chain("https://soroban-testnet.stellar.org", PASS, Keypair.fromSecret(process.env.RELAYER_SECRET!));
    const { server } = createRelayer({ chain, factory: process.env.FACTORY_ID, network: "testnet" });
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
    const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    const lines: string[] = [];
    const cli = async (home: string, env: Record<string, string | undefined>, ...argv: string[]) => {
      const p = parseArgs([...argv, "--home", home]);
      const ctx = buildCtx(p, { ...base, ...env });
      const before = ctx.out.lines.length;
      await run(ctx, p);
      const got = ctx.out.lines.slice(before);
      lines.push(...got);
      return got.join("\n");
    };
    const O = { HEIRLINE_RELAYER: url };

    await cli(owner, O, "keys", "init");
    await cli(owner, O, "plan", "create", "--total", "3", "--heirs", "alice:100", "--denominations", "1", "--demo", "--yes");
    const inv = await cli(owner, O, "invite", "--heir", "alice");
    const link = inv.split("\n").find((l) => l.length > 100 && !l.includes(" "))!;
    await cli(heir, O, "invite", "accept", link);
    await cli(owner, O, "invite", "collect", "--yes");
    const plan = JSON.parse(readFileSync(join(owner, "plan.json"), "utf8")) as { heirs: { shards: { address: string; ownerIndex: number }[] }[] };
    const shards = plan.heirs[0].shards;
    expect(shards.length).toBe(3);

    const fundOut = await cli(owner, O, "fund", "--yes");
    expect(fundOut).toMatch(/Pool balance left/);

    await cli(owner, O, "check-in");
    for (const s of shards) expect(await chain.read(NATIVE, "balance", [new Address(s.address).toScVal()])).toBe(10_000_000n);

    await cli(owner, O, "package", "export", "--heir", "alice", "--out", join(heir, "alice.pkg.json"));
    await sleep(65);
    // heir has no XLM and no relayer here: claim goes out through a direct fee payer
    const direct = { HEIRLINE_FEE_PAYER_SECRET: process.env.DIRECT_SECRET };
    await cli(heir, direct, "claim", "open", "--package", join(heir, "alice.pkg.json"));
    await sleep(45);
    await cli(heir, direct, "claim", "finish", "--package", join(heir, "alice.pkg.json"));

    const heirSeed = loadSeed(join(heir, "heir.key"), "e2e test passphrase");
    const ownerSeed = loadSeed(join(owner, "owner.key"), "e2e test passphrase");
    for (const [i, s] of shards.entries()) {
      const st = await chain.readState(s.address);
      expect(bytesToHex(st.owner_hash)).toBe(bytesToHex(sha256(deriveKeypair(heirSeed, "heir", i).publicKey)));
      expect(bytesToHex(st.owner_hash)).not.toBe(bytesToHex(sha256(deriveKeypair(ownerSeed, "owner", s.ownerIndex).publicKey)));
    }
    // the new owner (heir key) spends from shard 0 with the owner-action domain
    await cli(heir, direct, "spend", "--as", "heir", "--package", join(heir, "alice.pkg.json"), "--shard", shards[0].address, "--token", NATIVE, "--to", Keypair.fromSecret(process.env.DIRECT_SECRET!).publicKey(), "--amount", "5000000");
    expect(await chain.read(NATIVE, "balance", [new Address(shards[0].address).toScVal()])).toBe(5_000_000n);
    console.log(lines.join("\n"));
    server.close();
  }, 1_500_000);
});
