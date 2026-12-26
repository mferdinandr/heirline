// Real testnet run. Needs RUN_TESTNET=1, RELAYER_SECRET (fee payer), DIRECT_SECRET (a different funded account for the
// relayer-down path), FACTORY_ID. Uses the public golden seed: TESTNET DEMO ONLY. DEMO timers: period 60s, grace 40s.
import { randomBytes } from "node:crypto";
import type { AddressInfo } from "node:net";
import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex, hexToBytes } from "@noble/hashes/utils.js";
import { Keypair } from "@stellar/stellar-sdk";
import { describe, expect, it } from "vitest";
import { actionDigest, deriveKeypair, digestArgs, HEIR_ACTION_DOMAIN, heirCommit, signDigest } from "@heirline/core";
import { Chain, createRelayer } from "../src/index.js";

const run = process.env.RUN_TESTNET === "1";
const PASS = "Test SDF Network ; September 2015";
const RPC = process.env.RPC_URL ?? "https://soroban-testnet.stellar.org";
const SEED = hexToBytes("0102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f20");
const sleep = (s: number) => new Promise((r) => setTimeout(r, s * 1000));

describe.skipIf(!run)("relayer on testnet (integration)", () => {
  it("creates a shard, relays check-in, rejects tampering, opens a claim for a zero-balance heir, then finishes via another fee payer", async () => {
    const owner = deriveKeypair(SEED, "owner", 0);
    const heir = deriveKeypair(SEED, "heir", 0);
    const salt = new Uint8Array(32).fill(5);
    const chain = new Chain(RPC, PASS, Keypair.fromSecret(process.env.RELAYER_SECRET!));
    const { server } = createRelayer({ chain, factory: process.env.FACTORY_ID, network: "testnet" });
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    const post = async (path: string, body: unknown) => {
      const r = await fetch(base + path, { method: "POST", body: JSON.stringify(body) });
      return { status: r.status, body: (await r.json()) as Record<string, string> };
    };
    const sign = async (vault: string, method: string, params: Record<string, string>, who: "owner" | "heir"): Promise<Record<string, string>> => {
      const state = await chain.readState(vault);
      const k = who === "owner" ? owner : heir;
      const d = actionDigest({ domain: who === "heir" ? HEIR_ACTION_DOMAIN : undefined, networkPassphrase: PASS, vault, nonce: state.nonce, action: method, args: digestArgs(method, params) });
      return { pk: bytesToHex(k.publicKey), sig: bytesToHex(signDigest(d, k.secretKey)), ...params };
    };

    // 1. shard via /shard (random salt so the test can re-run)
    const created = await post("/shard", { salt: bytesToHex(randomBytes(32)), owner_hash: bytesToHex(sha256(owner.publicKey)), heir_commit: bytesToHex(heirCommit(heir.publicKey, salt)), period: "60", grace: "40" });
    expect(created.status).toBe(200);
    const vault = created.body.shard;
    console.log("shard", vault, "create tx", created.body.hash);
    await sleep(8);

    // 2. check-in relayed; signed time is kept, not the submit time
    const signedAt = Math.floor(Date.now() / 1000) - 2;
    const ok = await post("/submit", { vault, method: "check_in", params: await sign(vault, "check_in", { signed_at: String(signedAt) }, "owner") });
    expect(ok.status).toBe(200);
    console.log("relayed check_in tx", ok.body.txHash);
    expect((await chain.readState(vault)).last_seen).toBe(BigInt(signedAt));

    // 3. tampered argument: relayer pre-check rejects; the contract would too
    const tampered = await sign(vault, "check_in", { signed_at: String(signedAt + 1) }, "owner");
    tampered.signed_at = String(signedAt + 2);
    expect((await post("/submit", { vault, method: "check_in", params: tampered })).status).toBe(400);

    // 4. heir with no account opens the claim; relayer pays
    await sleep(65);
    const open = await post("/submit", { vault, method: "open_claim", params: await sign(vault, "open_claim", { salt: bytesToHex(salt) }, "heir") });
    expect(open.status).toBe(200);
    console.log("relayed open_claim tx", open.body.txHash);

    // 5. relayer "down": finish directly with a different fee payer, no relayer involved
    await sleep(45);
    const direct = new Chain(RPC, PASS, Keypair.fromSecret(process.env.DIRECT_SECRET!));
    const finish = await direct.submitAction({ vault, method: "finish_claim", params: await sign(vault, "finish_claim", {}, "heir") });
    console.log("direct finish_claim tx", finish);
    expect(bytesToHex((await chain.readState(vault)).owner_hash)).toBe(bytesToHex(sha256(heir.publicKey)));
    server.close();
  }, 400_000);
});
