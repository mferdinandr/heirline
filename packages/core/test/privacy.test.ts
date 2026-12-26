import { describe, expect, it } from "vitest";
import { csprng, jitterSignedAt, makeSchedule, MIN_GAP_MS, privacyScore, seededRng, splitShards, suggestDeposit } from "../src/index.js";

const U = 10_000_000n; // 1 token in base units

describe("shard splitting", () => {
  it("60/40 of 50000 with denomination 5000 (unit)", () => {
    const r = splitShards(50_000n * U, [{ id: "ani", bps: 6000 }, { id: "budi", bps: 4000 }], [5_000n * U]);
    expect(r.shardsByHeir).toEqual({ ani: 6, budi: 4 });
    expect(r.remainder).toBe(0n);
  });
  it("remainder is reported, not dropped (unit)", () => {
    const r = splitShards(50_300n * U, [{ id: "a", bps: 5000 }, { id: "b", bps: 5000 }], [5_000n * U]);
    expect(r.shardsByHeir).toEqual({ a: 5, b: 5 });
    expect(r.remainder).toBe(300n * U);
  });
  it("picks the denomination with the least remainder, ties to the larger (unit)", () => {
    const split = [{ id: "a", bps: 5000 }, { id: "b", bps: 5000 }];
    expect(splitShards(30_000n * U, split, [5_000n * U, 1_000n * U, 10_000n * U]).denomination).toBe(5_000n * U); // 10000 leaves a remainder
    expect(splitShards(20_000n * U, split, [5_000n * U, 10_000n * U]).denomination).toBe(10_000n * U); // tie -> larger
  });
  it("invalid inputs are rejected (unit)", () => {
    expect(() => splitShards(1n, [{ id: "a", bps: 5000 }], [1n])).toThrow(/10000/);
    expect(() => splitShards(100n * U, [{ id: "a", bps: 10000 }], [5_000n * U])).toThrow(/no allowed denomination/);
  });
});

describe("deposit suggestion", () => {
  it("deposit differs from the total and covers fees (unit)", () => {
    const total = 50_000n * U;
    const d = suggestDeposit(total, 10, U / 10n, 5n * U, seededRng(1));
    expect(d).not.toBe(total);
    expect(d).toBeGreaterThanOrEqual(total + (U / 10n) * 11n);
  });
});

describe("randomized schedules", () => {
  it("no same-window actions (unit)", () => {
    const t = makeSchedule({ count: 10, startMs: 0, windowMs: 6 * 3_600_000, rng: seededRng(42) });
    expect(t.length).toBe(10);
    for (let i = 1; i < t.length; i++) expect(t[i] - t[i - 1]).toBeGreaterThanOrEqual(MIN_GAP_MS);
    expect(t[9]).toBeLessThanOrEqual(6 * 3_600_000 + 9 * MIN_GAP_MS);
  });
  it("reproducible with a seed, different without (unit)", () => {
    const a = makeSchedule({ count: 5, startMs: 0, windowMs: 3_600_000, rng: seededRng(7) });
    const b = makeSchedule({ count: 5, startMs: 0, windowMs: 3_600_000, rng: seededRng(7) });
    const c = makeSchedule({ count: 5, startMs: 0, windowMs: 3_600_000, rng: seededRng(8) });
    expect(a).toEqual(b);
    expect(a).not.toEqual(c);
  });
  it("window too short is an error (unit)", () => {
    expect(() => makeSchedule({ count: 10, startMs: 0, windowMs: 1000, rng: seededRng(1) })).toThrow(/window too short/);
  });
  it("signed_at jitter never goes into the future and stays bounded (unit)", () => {
    const rng = seededRng(3);
    for (let i = 0; i < 200; i++) {
      const s = jitterSignedAt(1_000_000, 90, rng);
      expect(s).toBeLessThanOrEqual(1_000_000);
      expect(s).toBeGreaterThanOrEqual(1_000_000 - 90);
    }
    expect(csprng()).toBeLessThan(1);
  });
});

describe("privacy score", () => {
  const good = { poolDepositors: 150, shardCount: 8, minGapMs: 900_000, depositEqualsTotal: false, uniformDenomination: true, sameFeePayerForAllShards: false };
  it("low pool warning (unit)", () => {
    const r = privacyScore({ ...good, poolDepositors: 3 });
    expect(r.warnings.join(" ")).toMatch(/Few depositors/);
    expect(r.score).toBeLessThan(privacyScore(good).score);
  });
  it("no banned wording in any message (unit)", () => {
    const worst = privacyScore({ poolDepositors: 0, shardCount: 30, minGapMs: 0, depositEqualsTotal: true, uniformDenomination: false, sameFeePayerForAllShards: true });
    const text = [...worst.reasons, ...worst.warnings, ...privacyScore(good).reasons, ...privacyScore(good).warnings].join(" ").toLowerCase();
    for (const w of ["anonymous", "untraceable", "untrackable", "guaranteed", "100%", "mixer"]) expect(text).not.toContain(w);
    expect(worst.level).toBe("low");
  });
});
