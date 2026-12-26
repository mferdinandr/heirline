import { describe, expect, it } from "vitest";
import { bytesToHex } from "@noble/hashes/utils.js";
import { readFileSync, existsSync, writeFileSync } from "node:fs";
import { deriveKeypair, guardianCommit } from "../src/index.js";

const seed = new Uint8Array(32).map((_, i) => i + 1);
const path = new URL("../../../testdata/guardian-vector.json", import.meta.url);

describe("guardian commitment", () => {
  const pks = [0, 1, 2].map((i) => deriveKeypair(seed, "guardian", i).publicKey);
  const salt = new Uint8Array(32).fill(6);
  it("guardian keys differ from owner and heir keys (unit)", () => {
    expect(bytesToHex(pks[0])).not.toBe(bytesToHex(deriveKeypair(seed, "owner", 0).publicKey));
    expect(bytesToHex(pks[0])).not.toBe(bytesToHex(deriveKeypair(seed, "heir", 0).publicKey));
  });
  it("threshold and order change the commitment (unit)", () => {
    const a = bytesToHex(guardianCommit(pks, 2, salt));
    expect(bytesToHex(guardianCommit(pks, 3, salt))).not.toBe(a);
    expect(bytesToHex(guardianCommit([pks[1], pks[0], pks[2]], 2, salt))).not.toBe(a);
  });
  it("matches the frozen vector shared with the contract (unit)", () => {
    const v = { threshold: 2, saltHex: bytesToHex(salt), publicKeysSha256: pks.map((k) => bytesToHex(guardianCommit([k], 0, new Uint8Array(0)))), commitHex: bytesToHex(guardianCommit(pks, 2, salt)), pks: pks.map(bytesToHex) };
    if (process.env.UPDATE_VECTORS === "1" || !existsSync(path)) writeFileSync(path, JSON.stringify(v, null, 2) + "\n");
    expect(JSON.parse(readFileSync(path, "utf8"))).toEqual(v);
  });
});
