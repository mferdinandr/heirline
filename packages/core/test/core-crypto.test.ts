import { describe, expect, it } from "vitest";
import { bytesToHex, hexToBytes } from "@noble/hashes/utils.js";
import { readFileSync, existsSync } from "node:fs";
import { StrKey, nativeToScVal } from "@stellar/stellar-sdk";
import {
  actionDigest, deriveKeypair, heirCommit, ownerHash, PUBLIC_KEY_BYTES, SIGNATURE_BYTES,
  seedToWords, signDigest, verifyDigest, wordsToSeed, generateSeed, networkId,
} from "../src/index.js";

const seed = new Uint8Array(32).map((_, i) => i + 1);
const VAULT = StrKey.encodeContract(Buffer.alloc(32, 1));
const OTHER_VAULT = StrKey.encodeContract(Buffer.alloc(32, 2));
const PASS = "Test SDF Network ; September 2015";

describe("deterministic key derivation", () => {
  it("same seed same keys (unit)", () => {
    const a = deriveKeypair(seed, "owner", 0), b = deriveKeypair(seed, "owner", 0);
    expect(bytesToHex(a.publicKey)).toBe(bytesToHex(b.publicKey));
    expect(a.publicKey.length).toBe(PUBLIC_KEY_BYTES);
  });
  it("different shards differ (unit)", () => {
    expect(bytesToHex(deriveKeypair(seed, "owner", 0).publicKey)).not.toBe(bytesToHex(deriveKeypair(seed, "owner", 1).publicKey));
  });
  it("role separation (unit)", () => {
    expect(bytesToHex(deriveKeypair(seed, "owner", 0).publicKey)).not.toBe(bytesToHex(deriveKeypair(seed, "heir", 0).publicKey));
  });
});

describe("recovery phrase", () => {
  it("round trip (unit)", () => {
    const s = generateSeed();
    const words = seedToWords(s);
    expect(words.split(" ").length).toBe(24);
    expect(bytesToHex(wordsToSeed(words))).toBe(bytesToHex(s));
  });
  it("bad checksum (unit)", () => {
    const words = seedToWords(seed).split(" ");
    words[23] = words[23] === "abandon" ? "ability" : "abandon";
    expect(() => wordsToSeed(words.join(" "))).toThrow(/invalid recovery phrase/);
  });
});

describe("commitments", () => {
  const owner = deriveKeypair(seed, "owner", 0), heir = deriveKeypair(seed, "heir", 0);
  const salt = new Uint8Array(32).fill(7);
  it("owner hash length (unit)", () => expect(ownerHash(owner.publicKey).length).toBe(32));
  it("salt changes commitment (unit)", () => {
    const c1 = heirCommit(heir.publicKey, salt), c2 = heirCommit(heir.publicKey, new Uint8Array(32).fill(8));
    expect(bytesToHex(c1)).not.toBe(bytesToHex(c2));
  });
});

describe("action digest and signing", () => {
  const owner = deriveKeypair(seed, "owner", 0);
  const base = { networkPassphrase: PASS, vault: VAULT, nonce: 0n, action: "check_in" };
  it("digest binds network, vault, nonce, action (unit)", () => {
    const d = bytesToHex(actionDigest(base));
    expect(bytesToHex(actionDigest({ ...base, networkPassphrase: "Public Global Stellar Network ; September 2015" }))).not.toBe(d);
    expect(bytesToHex(actionDigest({ ...base, vault: OTHER_VAULT }))).not.toBe(d);
    expect(bytesToHex(actionDigest({ ...base, nonce: 1n }))).not.toBe(d);
    expect(bytesToHex(actionDigest({ ...base, action: "spend" }))).not.toBe(d);
  });
  it("signature verifies and has expected size (unit)", () => {
    const d = actionDigest(base), sig = signDigest(d, owner.secretKey);
    expect(sig.length).toBe(SIGNATURE_BYTES);
    expect(verifyDigest(sig, d, owner.publicKey)).toBe(true);
  });
  it("context mismatch fails (unit)", () => {
    const d = actionDigest(base), sig = signDigest(d, owner.secretKey);
    expect(verifyDigest(sig, d, owner.publicKey, new TextEncoder().encode("other"))).toBe(false);
  });
});

describe("contract interop fixture", () => {
  const path = new URL("../../../testdata/interop-check-in.json", import.meta.url);
  const SIGNED_AT = 1000400n;
  const build = () => {
    const owner = deriveKeypair(seed, "owner", 0);
    const digest = actionDigest({ networkPassphrase: PASS, vault: VAULT, nonce: 0n, action: "check_in", args: [nativeToScVal(SIGNED_AT, { type: "u64" })] });
    return {
      publicKeyHex: bytesToHex(owner.publicKey),
      vault: VAULT,
      networkPassphrase: PASS,
      networkIdHex: bytesToHex(networkId(PASS)),
      nonce: 0,
      signedAt: Number(SIGNED_AT),
      digestHex: bytesToHex(digest),
      signatureHex: bytesToHex(signDigest(digest, owner.secretKey)),
    };
  };
  it("committed fixture is a valid signature over its digest (unit)", () => {
    const f = JSON.parse(readFileSync(path, "utf8"));
    const owner = deriveKeypair(seed, "owner", 0);
    expect(f.publicKeyHex).toBe(bytesToHex(owner.publicKey));
    const digest = actionDigest({ networkPassphrase: PASS, vault: VAULT, nonce: 0n, action: "check_in", args: [nativeToScVal(SIGNED_AT, { type: "u64" })] });
    expect(f.digestHex).toBe(bytesToHex(digest));
    expect(verifyDigest(hexToBytes(f.signatureHex), digest, owner.publicKey)).toBe(true);
  });
  if (process.env.UPDATE_VECTORS === "1") {
    it("writes interop fixture", async () => {
      const { writeFileSync } = await import("node:fs");
      writeFileSync(path, JSON.stringify(build(), null, 2) + "\n");
    });
  }
});

describe("golden vectors", () => {
  const path = new URL("../../../testdata/vectors.json", import.meta.url);
  const compute = () => {
    const owner = deriveKeypair(seed, "owner", 0), heir = deriveKeypair(seed, "heir", 0);
    const salt = new Uint8Array(32).fill(7);
    return {
      seedHex: bytesToHex(seed),
      words: seedToWords(seed),
      ownerPublicKeySha256: bytesToHex(ownerHash(owner.publicKey)),
      heirPublicKeySha256: bytesToHex(ownerHash(heir.publicKey)),
      saltHex: bytesToHex(salt),
      heirCommitHex: bytesToHex(heirCommit(heir.publicKey, salt)),
      vault: VAULT,
      networkPassphrase: PASS,
      checkInDigestHex: bytesToHex(actionDigest({ networkPassphrase: PASS, vault: VAULT, nonce: 0n, action: "check_in" })),
    };
  };
  it("matches committed vectors (unit)", () => {
    if (!existsSync(path)) throw new Error("testdata/vectors.json missing; run with UPDATE_VECTORS=1 once");
    expect(JSON.parse(readFileSync(path, "utf8"))).toEqual(compute());
  });
  it("hexToBytes sanity", () => expect(hexToBytes("0a").length).toBe(1));
  if (process.env.UPDATE_VECTORS === "1") {
    it("writes vectors", async () => {
      const { writeFileSync } = await import("node:fs");
      writeFileSync(path, JSON.stringify(compute(), null, 2) + "\n");
    });
  }
});
