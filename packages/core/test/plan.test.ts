import { describe, expect, it } from "vitest";
import { bytesToHex } from "@noble/hashes/utils.js";
import { StrKey } from "@stellar/stellar-sdk";
import {
  canonicalJson, deriveKemKeypair, deriveKeypair, heirView, makeShardEntry, openPackage, parsePackage, sealPackage,
  UnsupportedVersion, verifyShards, type PlanV1, type StateReader,
} from "../src/index.js";

const seed = new Uint8Array(32).map((_, i) => i + 1);
const addr = (n: number) => StrKey.encodeContract(Buffer.alloc(32, n));
const entry = (heir: number, idx: number, n: number, withKey = false) =>
  makeShardEntry(idx, addr(n), deriveKeypair(seed, "heir", idx).publicKey, new Uint8Array(32).fill(heir), withKey);

const plan = (): PlanV1 => ({
  version: 1,
  network: "Test SDF Network ; September 2015",
  heirs: [
    { id: "ani", shards: [entry(1, 0, 10), entry(1, 1, 11)] },
    { id: "budi", shards: [entry(2, 2, 12, true)] },
  ],
});

describe("versioned schema", () => {
  it("unknown version rejected (unit)", () => {
    expect(() => parsePackage(JSON.stringify({ version: 99 }))).toThrow(UnsupportedVersion);
    expect(() => heirView({ ...plan(), version: 2 as unknown as 1 }, "ani")).toThrow(UnsupportedVersion);
  });
});

describe("per-heir view", () => {
  it("heir sees only own shards (unit)", () => {
    const v = JSON.stringify(heirView(plan(), "ani"));
    expect(v).toContain(addr(10));
    expect(v).not.toContain(addr(12));
    expect(v).not.toContain("budi");
  });
  it("no percentages or totals anywhere (unit)", () => {
    const keys = [...JSON.stringify(heirView(plan(), "ani")).matchAll(/"([A-Za-z]+)":/g)].map((m) => m[1].toLowerCase());
    for (const banned of ["percent", "percentage", "share", "total", "amount", "bps", "count"]) expect(keys.some((k) => k.includes(banned))).toBe(false);
  });
  it("canonical json is stable (unit)", () => {
    expect(canonicalJson({ b: 1, a: [2, { d: 1, c: 2 }] })).toBe('{"a":[2,{"c":2,"d":1}],"b":1}');
  });
});

describe("encryption", () => {
  const kem = deriveKemKeypair(seed, "heir:ani");
  it("round trip (unit)", async () => {
    const pkg = heirView(plan(), "ani");
    const out = await openPackage<typeof pkg>(await sealPackage(pkg, kem.publicKey, "ani"), kem.secretKey, "ani");
    expect(canonicalJson(out)).toBe(canonicalJson(pkg));
  });
  it("wrong recipient fails (unit)", async () => {
    const sealed = await sealPackage(heirView(plan(), "ani"), kem.publicKey, "ani");
    await expect(openPackage(sealed, deriveKemKeypair(seed, "heir:budi").secretKey, "ani")).rejects.toThrow();
    await expect(openPackage(sealed, kem.secretKey, "budi")).rejects.toThrow(); // label is bound as AAD
  });
  it("tamper detected (unit)", async () => {
    const sealed = await sealPackage(heirView(plan(), "ani"), kem.publicKey, "ani");
    const b = sealed.ciphertext.split("");
    b[10] = b[10] === "0" ? "1" : "0";
    await expect(openPackage({ ...sealed, ciphertext: b.join("") }, kem.secretKey, "ani")).rejects.toThrow();
  });
});

describe("commitment verification", () => {
  const p = plan();
  const chain = (override: Record<string, string> = {}): StateReader => ({
    async heirCommit(a) {
      if (a in override) return override[a] === "" ? null : Uint8Array.from(Buffer.from(override[a], "hex"));
      for (const h of p.heirs) for (const s of h.shards) if (s.address === a) return Uint8Array.from(Buffer.from(s.commitmentHex, "hex"));
      return null;
    },
  });
  const all = p.heirs.flatMap((h) => h.shards);
  it("match (unit)", async () => {
    expect((await verifyShards(all, chain())).every((c) => c.ok)).toBe(true);
  });
  it("mismatch names the shard (unit)", async () => {
    const r = await verifyShards(all, chain({ [addr(11)]: bytesToHex(new Uint8Array(32).fill(5)) }));
    expect(r.filter((c) => !c.ok).map((c) => c.address)).toEqual([addr(11)]);
    expect(r.find((c) => !c.ok)?.reason).toBe("commitment-differs");
  });
  it("missing shard and tampered package detected (unit)", async () => {
    expect((await verifyShards(all, chain({ [addr(10)]: "" }))).find((c) => c.address === addr(10))?.reason).toBe("missing-on-chain");
    const bad = [{ ...all[2], saltHex: bytesToHex(new Uint8Array(32).fill(9)) }];
    expect((await verifyShards(bad, chain()))[0].reason).toBe("package-inconsistent");
  });
});

describe("frozen plan vectors", () => {
  it("canonical form of a fixed plan is stable (unit)", () => {
    const p = plan();
    expect(canonicalJson(heirView(p, "budi"))).toMatchSnapshot();
  });
});
