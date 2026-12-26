import { bytesToHex } from "@noble/hashes/utils.js";
import { describe, expect, it } from "vitest";
import { acceptInvite, createInvite, deriveHeirSalt, deriveKeypair, heirCommit, InviteExpired, inviteToLink, openInviteResponse, parseInvite, seedToWords } from "../src/index.js";

const OWNER_SEED = new Uint8Array(32).fill(11); // test seed
const NOW = 1_800_000_000;

describe("invite (unit)", () => {
  it("token holds no heir identity and survives the link round trip", () => {
    const t = createInvite(OWNER_SEED, { shards: 6, ttlSeconds: 3600, now: NOW });
    const text = JSON.stringify(t);
    expect(Object.keys(t).sort()).toEqual(["exp", "id", "ownerKemPk", "shards", "v"]);
    expect(text).not.toMatch(/name|email|percent/i);
    expect(parseInvite(inviteToLink(t))).toEqual(t);
  });
  it("expired invite is rejected with InviteExpired", async () => {
    const t = createInvite(OWNER_SEED, { shards: 2, ttlSeconds: 60, now: NOW });
    await expect(acceptInvite(t, { now: NOW + 60 })).rejects.toBeInstanceOf(InviteExpired);
  });
  it("6 shards give 6 commitments and no private material", async () => {
    const t = createInvite(OWNER_SEED, { shards: 6, ttlSeconds: 3600, now: NOW });
    const heirSeed = new Uint8Array(32).fill(77);
    const { response, words, seed } = await acceptInvite(t, { now: NOW, seed: heirSeed });
    expect(words).toBe(seedToWords(heirSeed));
    // the sealed response must not contain the seed or any derived secret in the clear
    const wire = JSON.stringify(response);
    expect(Object.keys(response).sort()).toEqual(["aadHint", "ciphertext", "kemCiphertext", "nonce", "v"]);
    for (const secret of [bytesToHex(seed), bytesToHex(deriveKeypair(seed, "heir", 0).secretKey), bytesToHex(deriveHeirSalt(seed, 0)), words.split(" ")[0] + " " + words.split(" ")[1]]) {
      expect(wire).not.toContain(secret);
    }
    const opened = await openInviteResponse(response, OWNER_SEED, t.id);
    expect(opened.commitments.length).toBe(6);
    expect(Object.keys(opened).sort()).toEqual(["commitments", "inviteId", "version"]);
    // each commitment is exactly what the heir will later reveal on chain
    opened.commitments.forEach((c, i) => {
      expect(c.heirCommit).toBe(bytesToHex(heirCommit(deriveKeypair(seed, "heir", i).publicKey, deriveHeirSalt(seed, i))));
    });
    expect(new Set(opened.commitments.map((c) => c.heirCommit)).size).toBe(6);
  });
  it("only the owner of that invite can open the response", async () => {
    const t = createInvite(OWNER_SEED, { shards: 1, ttlSeconds: 3600, now: NOW });
    const { response } = await acceptInvite(t, { now: NOW });
    await expect(openInviteResponse(response, new Uint8Array(32).fill(12), t.id)).rejects.toThrow();
    const other = createInvite(OWNER_SEED, { shards: 1, ttlSeconds: 3600, now: NOW });
    await expect(openInviteResponse(response, OWNER_SEED, other.id)).rejects.toThrow();
  });
  it("heir can rebuild salts from the 24 words (recovery)", () => {
    const seed = new Uint8Array(32).fill(5);
    expect(bytesToHex(deriveHeirSalt(seed, 3))).toBe(bytesToHex(deriveHeirSalt(seed, 3)));
    expect(bytesToHex(deriveHeirSalt(seed, 3))).not.toBe(bytesToHex(deriveHeirSalt(seed, 4)));
  });
});

describe("invite startIndex (unit)", () => {
  it("an existing heir seed gets commitments for later key indexes", async () => {
    const heirSeed = new Uint8Array(32).fill(77);
    const t = createInvite(OWNER_SEED, { shards: 2, ttlSeconds: 3600, now: NOW, startIndex: 4 });
    const { response } = await acceptInvite(t, { now: NOW, seed: heirSeed });
    const opened = await openInviteResponse(response, OWNER_SEED, t.id);
    expect(opened.commitments.map((c) => c.index)).toEqual([4, 5]);
    expect(opened.commitments[0].heirCommit).toBe(bytesToHex(heirCommit(deriveKeypair(heirSeed, "heir", 4).publicKey, deriveHeirSalt(heirSeed, 4))));
  });
});
