import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { AddressInfo } from "node:net";
import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex } from "@noble/hashes/utils.js";
import { Keypair, StrKey } from "@stellar/stellar-sdk";
import { describe, expect, it } from "vitest";
import { actionDigest, deriveKeypair, digestArgs, HEIR_ACTION_DOMAIN, heirCommit, signDigest } from "@heirline/core";
import { Chain, createRelayer, JitterQueue, jitterTimes, PolicyError, precheck, RateLimiter, type SubmitRequest, type VaultState } from "../src/index.js";

const PASS = "Test SDF Network ; September 2015";
const VAULT = StrKey.encodeContract(Buffer.alloc(32, 7));
const SEED = new Uint8Array(32).fill(42); // test seed, not a real key
const owner = deriveKeypair(SEED, "owner", 0);
const heir = deriveKeypair(SEED, "heir", 0);
const SALT = new Uint8Array(32).fill(3);
const NOW = 2_000_000;

const state = (over: Partial<VaultState> = {}): VaultState => ({
  nonce: 4n, owner_hash: sha256(owner.publicKey), heir_commit: heirCommit(heir.publicKey, SALT), guardian_commit: null, last_seen: BigInt(NOW - 1000), ...over,
});

function signedCheckIn(signedAt: number, nonce = 4n): SubmitRequest {
  const params = { signed_at: String(signedAt) };
  const d = actionDigest({ networkPassphrase: PASS, vault: VAULT, nonce, action: "check_in", args: digestArgs("check_in", params) });
  return { vault: VAULT, method: "check_in", params: { pk: bytesToHex(owner.publicKey), sig: bytesToHex(signDigest(d, owner.secretKey)), ...params } };
}
const code = (fn: () => void): string | undefined => {
  try {
    fn();
  } catch (e) {
    return (e as PolicyError).code;
  }
};

describe("policy (unit)", () => {
  it("accepts a correctly signed check_in", () => {
    expect(code(() => precheck(signedCheckIn(NOW - 5), state(), PASS, NOW))).toBeUndefined();
  });
  it("rejects an unsigned action (unit)", () => {
    const r = signedCheckIn(NOW - 5);
    r.params.sig = "00".repeat(3309);
    expect(code(() => precheck(r, state(), PASS, NOW))).toBe("bad_signature");
    delete r.params.sig;
    expect(code(() => precheck(r, state(), PASS, NOW))).toBe("bad_request");
  });
  it("rejects a tampered argument (unit)", () => {
    const r = signedCheckIn(NOW - 5);
    r.params.signed_at = String(NOW - 4);
    expect(code(() => precheck(r, state(), PASS, NOW))).toBe("bad_signature");
  });
  it("rejects a signature for another nonce or vault (unit)", () => {
    expect(code(() => precheck(signedCheckIn(NOW - 5, 3n), state(), PASS, NOW))).toBe("bad_signature");
  });
  it("rejects the wrong owner key before verifying (unit)", () => {
    expect(code(() => precheck(signedCheckIn(NOW - 5), state({ owner_hash: new Uint8Array(32) }), PASS, NOW))).toBe("not_owner");
  });
  it("never alters signed time: future or stale signed_at is refused, not rewritten (unit)", () => {
    expect(code(() => precheck(signedCheckIn(NOW + 500), state(), PASS, NOW))).toBe("invalid_time");
    expect(code(() => precheck(signedCheckIn(NOW - 2000), state(), PASS, NOW))).toBe("invalid_time");
  });
  it("rejects unknown actions (unit)", () => {
    expect(code(() => precheck({ vault: VAULT, method: "rotate_owner", params: {} }, state(), PASS, NOW))).toBe("unsupported_action");
    expect(code(() => precheck({ vault: VAULT, method: "__proto__", params: {} }, state(), PASS, NOW))).toBe("unsupported_action");
  });
  it("checks heir commitment for open_claim (unit)", () => {
    const d = actionDigest({ domain: HEIR_ACTION_DOMAIN, networkPassphrase: PASS, vault: VAULT, nonce: 4n, action: "open_claim", args: [] });
    const r: SubmitRequest = { vault: VAULT, method: "open_claim", params: { pk: bytesToHex(heir.publicKey), salt: bytesToHex(SALT), sig: bytesToHex(signDigest(d, heir.secretKey)) } };
    expect(code(() => precheck(r, state(), PASS, NOW))).toBeUndefined();
    expect(code(() => precheck(r, state({ heir_commit: new Uint8Array(32) }), PASS, NOW))).toBe("not_heir");
  });
  it("allows refresh without a signature (unit)", () => {
    expect(code(() => precheck({ vault: VAULT, method: "refresh", params: {} }, state(), PASS, NOW))).toBeUndefined();
  });
});

describe("jitter and queue (unit)", () => {
  it("10 queued actions get distinct times inside the window", () => {
    const t = jitterTimes(10, 1000, 60);
    expect(new Set(t).size).toBe(10);
    expect(t.every((x) => x >= 1000 && x <= 61_000)).toBe(true);
  });
  it("queue spreads items, keeps requests untouched and survives restart", () => {
    const file = join(mkdtempSync(join(tmpdir(), "relayer-")), "q.json");
    const q = new JitterQueue(file);
    const req = signedCheckIn(NOW - 5);
    const items = Array.from({ length: 10 }, () => q.enqueue({ ...req, windowSeconds: 30 }, 10_000));
    expect(new Set(items.map((i) => i.runAt)).size).toBe(10);
    expect(items.every((i) => i.runAt >= 10_000 && i.runAt <= 40_000)).toBe(true);
    const again = new JitterQueue(file);
    expect(again.size).toBe(10);
    expect(again.list()[0].request.params.signed_at).toBe(req.params.signed_at);
    expect(again.due(40_000).length).toBe(10);
    expect(again.due(9_999).length).toBe(0);
  });
});

describe("rate limit (unit)", () => {
  it("blocks after the maximum inside the window", () => {
    const l = new RateLimiter(2, 1000);
    expect([l.allow("a", 0), l.allow("a", 1), l.allow("a", 2), l.allow("b", 2), l.allow("a", 1500)]).toEqual([true, true, false, true, true]);
  });
});

describe("http (unit, fake chain)", () => {
  it("rejects unsigned posts without touching the chain, and /status shows no secret", async () => {
    const payer = Keypair.random();
    let submitted = 0;
    const chain = { passphrase: PASS, payerAddress: payer.publicKey(), readState: async () => state(), submitAction: async () => (++submitted, "hash") } as unknown as Chain;
    const { server } = createRelayer({ chain, network: "testnet", now: () => NOW * 1000 });
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    const bad = signedCheckIn(NOW - 5);
    bad.params.sig = "00".repeat(3309);
    const r1 = await fetch(`${base}/submit`, { method: "POST", body: JSON.stringify(bad) });
    expect(r1.status).toBe(400);
    expect(submitted).toBe(0);
    const ok = await fetch(`${base}/submit`, { method: "POST", body: JSON.stringify(signedCheckIn(NOW - 5)) });
    expect(ok.status).toBe(200);
    expect(submitted).toBe(1);
    const queued = await fetch(`${base}/submit`, { method: "POST", body: JSON.stringify({ ...signedCheckIn(NOW - 5), windowSeconds: 30 }) });
    expect(queued.status).toBe(202);
    const status = await (await fetch(`${base}/status`)).text();
    expect(status).toContain(payer.publicKey());
    expect(status).not.toContain(payer.secret());
    expect(submitted).toBe(1); // queued item has not run yet
    server.close();
  });
});
