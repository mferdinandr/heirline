// Real testnet run with DEMO timers (period 60s, grace 40s). Needs RUN_TESTNET=1, RELAYER_SECRET, FACTORY_ID. Test seeds only.
import type { AddressInfo } from "node:net";
import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex, randomBytes } from "@noble/hashes/utils.js";
import { Keypair } from "@stellar/stellar-sdk";
import { describe, expect, it } from "vitest";
import { actionDigest, deriveKeypair, digestArgs, HEIR_ACTION_DOMAIN, heirCommit, signDigest } from "@heirline/core";
import { Chain, createRelayer } from "@heirline/relayer";
import { DAY_LEDGERS, Keeper, MemoryNotifier, relayerKeeperChain } from "../src/index.js";

const PASS = "Test SDF Network ; September 2015";

describe.skipIf(process.env.RUN_TESTNET !== "1")("keeper on testnet (integration, DEMO timers)", () => {
  it("alerts when a claim opens and refreshes TTL without touching ownership", async () => {
    const chain = new Chain("https://soroban-testnet.stellar.org", PASS, Keypair.fromSecret(process.env.RELAYER_SECRET!));
    const { server } = createRelayer({ chain, factory: process.env.FACTORY_ID, network: "testnet" });
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    const seed = new Uint8Array(32).fill(51);
    const owner = deriveKeypair(seed, "owner", 0);
    const heir = deriveKeypair(seed, "heir", 0);
    const salt = new Uint8Array(32).fill(8);
    const created = await (await fetch(`${base}/shard`, { method: "POST", body: JSON.stringify({ salt: bytesToHex(randomBytes(32)), owner_hash: bytesToHex(sha256(owner.publicKey)), heir_commit: bytesToHex(heirCommit(heir.publicKey, salt)), period: "60", grace: "40" }) })).json() as { shard: string };
    const shard = created.shard;
    console.log("keeper test shard", shard);

    const kc = relayerKeeperChain(chain, base);
    const notifier = new MemoryNotifier();
    const keeper = new Keeper({ chain: kc, notifier, now: () => Math.floor(Date.now() / 1000), leadSeconds: 3600, refreshBelowLedgers: 12 * DAY_LEDGERS });
    const cfg = [{ address: shard, label: "DEMO shard", contacts: { owner: ["owner@demo"], guardians: ["guardian@demo"] } }];
    const before = (await chain.read(shard, "state")) as Record<string, unknown>;
    const ttlBefore = await kc.ttlLedgers(shard);
    expect(ttlBefore).toBeLessThan(12 * DAY_LEDGERS); // new instances start near 7 days

    // first pass: refresh happens (and a reminder, since the 60s period is inside the lead time)
    const r1 = await keeper.runOnce(cfg);
    expect(r1.errors).toEqual([]);
    expect(r1.refreshed.length).toBe(1);
    console.log("keeper refresh tx", r1.refreshed[0].txHash);
    expect(await kc.ttlLedgers(shard)).toBeGreaterThan(40 * DAY_LEDGERS);
    const after = (await chain.read(shard, "state")) as Record<string, unknown>;
    expect(JSON.stringify(after, (_k, v) => (typeof v === "bigint" ? v.toString() : v))).toBe(JSON.stringify(before, (_k, v) => (typeof v === "bigint" ? v.toString() : v)));

    // heir opens a claim after the period; keeper alerts owner and guardians
    await new Promise((r) => setTimeout(r, 66_000));
    const state = await chain.readState(shard);
    const d = actionDigest({ domain: HEIR_ACTION_DOMAIN, networkPassphrase: PASS, vault: shard, nonce: state.nonce, action: "open_claim", args: digestArgs("open_claim", {}) });
    const open = await fetch(`${base}/submit`, { method: "POST", body: JSON.stringify({ vault: shard, method: "open_claim", params: { pk: bytesToHex(heir.publicKey), salt: bytesToHex(salt), sig: bytesToHex(signDigest(d, heir.secretKey)) } }) });
    expect(open.status).toBe(200);
    const r2 = await keeper.runOnce(cfg);
    const claim = notifier.sent.find((a) => a.kind === "claim_opened");
    expect(claim?.to).toEqual(["owner@demo", "guardian@demo"]);
    expect(r2.refreshed.length).toBe(0); // TTL is fresh, nothing to refresh
    server.close();
  }, 300_000);
});
