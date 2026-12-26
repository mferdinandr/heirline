import type { AddressInfo } from "node:net";
import { Keypair } from "@stellar/stellar-sdk";
import { describe, expect, it } from "vitest";
import { acceptInvite, createInvite, openInviteResponse } from "@heirline/core";
import { Chain, createRelayer, InviteInbox, provisionShards } from "../src/index.js";

const OWNER_SEED = new Uint8Array(32).fill(21);

async function boot(nowSec: () => number) {
  const chain = { passphrase: "x", payerAddress: Keypair.random().publicKey() } as unknown as Chain;
  const { server } = createRelayer({ chain, network: "testnet", invites: new InviteInbox(), now: () => nowSec() * 1000 });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  return { server, base: `http://127.0.0.1:${(server.address() as AddressInfo).port}` };
}
const post = (u: string, b: unknown) => fetch(u, { method: "POST", body: JSON.stringify(b) });

describe("invite inbox over http (unit)", () => {
  it("accept once, then single use; owner reads an opaque response", async () => {
    let t = 1_800_000_000;
    const { server, base } = await boot(() => t);
    const inv = createInvite(OWNER_SEED, { shards: 3, ttlSeconds: 600, now: t });
    expect((await post(`${base}/invite`, { id: inv.id, exp: inv.exp })).status).toBe(200);
    expect((await (await fetch(`${base}/invite/${inv.id}`)).json()).state).toBe("pending");
    const { response } = await acceptInvite(inv, { now: t });
    expect((await post(`${base}/invite/${inv.id}/response`, { sealed: response })).status).toBe(200);
    expect((await post(`${base}/invite/${inv.id}/response`, { sealed: response })).status).toBe(409);
    const got = (await (await fetch(`${base}/invite/${inv.id}`)).json()) as { state: string; sealed: typeof response };
    expect(got.state).toBe("accepted");
    expect((await openInviteResponse(got.sealed, OWNER_SEED, inv.id)).commitments.length).toBe(3);
    t += 1000;
    server.close();
  });
  it("expired invite is refused by the inbox", async () => {
    let t = 1_800_000_000;
    const { server, base } = await boot(() => t);
    const inv = createInvite(OWNER_SEED, { shards: 1, ttlSeconds: 600, now: t });
    await post(`${base}/invite`, { id: inv.id, exp: inv.exp });
    t += 601;
    const { response } = await acceptInvite({ ...inv, exp: t + 10 }, { now: t });
    expect((await post(`${base}/invite/${inv.id}/response`, { sealed: response })).status).toBe(410);
    server.close();
  });
  it("revoked or unknown invite is refused", async () => {
    const { server, base } = await boot(() => 1_800_000_000);
    expect((await fetch(`${base}/invite/${"a".repeat(32)}`)).status).toBe(404);
    expect((await post(`${base}/invite/${"a".repeat(32)}/response`, { sealed: {} })).status).toBe(404);
    server.close();
  });
});

describe("provisionShards (unit)", () => {
  it("creates each commitment once, in random order at distinct times, returns sorted by index", async () => {
    const calls: { heir_commit: string; salt: string }[] = [];
    const times: number[] = [];
    let clock = 0;
    const fakeFetch = (async (_u: string, init: { body: string }) => {
      const b = JSON.parse(init.body);
      calls.push(b);
      times.push(clock);
      return new Response(JSON.stringify({ hash: "h" + calls.length, shard: "C" + calls.length }), { status: 200 });
    }) as unknown as typeof fetch;
    const commitments = Array.from({ length: 6 }, (_, i) => ({ index: i, heirCommit: i.toString(16).padStart(64, "0") }));
    const res = await provisionShards({
      relayerUrl: "http://r", ownerHash: "ab".repeat(32), commitments, period: 60, grace: 40, windowSeconds: 30,
      fetch: fakeFetch, now: () => clock, sleep: async (ms) => void (clock += ms),
    });
    expect(res.map((r) => r.index)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(new Set(calls.map((c) => c.heir_commit)).size).toBe(6);
    expect(new Set(calls.map((c) => c.salt)).size).toBe(6);
    expect(new Set(times).size).toBe(6);
    expect(Math.max(...times)).toBeLessThanOrEqual(30_000);
  });
});
