import { randomBytes } from "@noble/hashes/utils.js";
import type { Rng } from "./split.js";

/** Deterministic PRNG for tests and reproducible plans (mulberry32). */
export function seededRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Production RNG from the OS CSPRNG. */
export const csprng: Rng = () => {
  const b = randomBytes(4);
  return new DataView(b.buffer, b.byteOffset, 4).getUint32(0, false) / 4294967296;
};

export const MIN_GAP_MS = 60_000; // about 12 ledgers: never two actions of one plan in the same ledger window

/**
 * `count` action times inside [startMs, startMs+windowMs], sorted, each at least `minGapMs` after the
 * previous one. Sample uniformly in the slack, then add the cumulative gaps.
 */
export function makeSchedule(opts: { count: number; startMs: number; windowMs: number; minGapMs?: number; rng: Rng }): number[] {
  const gap = opts.minGapMs ?? MIN_GAP_MS;
  const slack = opts.windowMs - (opts.count - 1) * gap;
  if (opts.count <= 0) return [];
  if (slack < 0) throw new Error("window too short for the minimum gap; lengthen the window");
  const u = Array.from({ length: opts.count }, () => opts.rng() * slack).sort((a, b) => a - b);
  return u.map((x, i) => Math.floor(opts.startMs + x + i * gap));
}

/** signed_at for a check-in, moved a little into the past so shards do not share one value. Never in the future. */
export function jitterSignedAt(nowSec: number, maxSkewSec: number, rng: Rng): number {
  return nowSec - Math.floor(rng() * (maxSkewSec + 1));
}
