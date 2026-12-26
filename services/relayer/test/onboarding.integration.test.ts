// Real testnet run: invite -> heir accepts -> shards created from the returned commitments.
// Needs RUN_TESTNET=1, RELAYER_SECRET, FACTORY_ID. DEMO timers (period 60s, grace 40s). Test seeds only.
import type { AddressInfo } from "node:net";
import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex } from "@noble/hashes/utils.js";
import { Address, Keypair } from "@stellar/stellar-sdk";
import { describe, expect, it } from "vitest";
import { acceptInvite, createInvite, openInviteResponse, deriveKeypair } from "@heirline/core";
import { Chain, createRelayer, InviteInbox, provisionShards } from "../src/index.js";

const NATIVE_SAC = "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC";
const PASS = "Test SDF Network ; September 2015";

describe.skipIf(process.env.RUN_TESTNET !== "1")("heir onboarding on testnet (integration)", () => {
  it("creates empty shards whose heir_commit equals what the heir returned", async () => {
    const chain = new Chain(process.env.RPC_URL ?? "https://soroban-testnet.stellar.org", PASS, Keypair.fromSecret(process.env.RELAYER_SECRET!));
    const { server } = createRelayer({ chain, factory: process.env.FACTORY_ID, network: "testnet", invites: new InviteInbox() });
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    const ownerSeed = new Uint8Array(32).fill(31);
    const now = Math.floor(Date.now() / 1000);

    const inv = createInvite(ownerSeed, { shards: 2, ttlSeconds: 600, now });
    await fetch(`${base}/invite`, { method: "POST", body: JSON.stringify({ id: inv.id, exp: inv.exp }) });
    const { response } = await acceptInvite(inv, { now });
    await fetch(`${base}/invite/${inv.id}/response`, { method: "POST", body: JSON.stringify({ sealed: response }) });
    const got = (await (await fetch(`${base}/invite/${inv.id}`)).json()) as { sealed: typeof response };
    const { commitments } = await openInviteResponse(got.sealed, ownerSeed, inv.id);

    const ownerHash = bytesToHex(sha256(deriveKeypair(ownerSeed, "owner", 0).publicKey));
    const shards = await provisionShards({ relayerUrl: base, ownerHash, commitments, period: 60, grace: 40, windowSeconds: 6 });
    expect(shards.length).toBe(2);
    for (const sh of shards) {
      console.log("shard", sh.index, sh.shard, sh.txHash);
      const state = (await chain.read(sh.shard, "state")) as Record<string, unknown>;
      expect(bytesToHex(new Uint8Array(state.heir_commit as Uint8Array))).toBe(commitments[sh.index].heirCommit);
      expect(await chain.read(NATIVE_SAC, "balance", [new Address(sh.shard).toScVal()])).toBe(0n);
      // no heir identity or percentage anywhere in contract state
      expect(Object.keys(state).sort()).toEqual(["claim_opened_at", "claimant_hash", "delay_used", "grace", "guardian_commit", "heir_commit", "last_seen", "nonce", "owner_hash", "period"].sort());
    }
    server.close();
  }, 200_000);
});
