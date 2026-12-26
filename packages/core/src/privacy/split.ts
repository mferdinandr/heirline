export interface Allocation {
  id: string;
  bps: number; // basis points, all allocations sum to 10000
}

export interface SplitResult {
  denomination: bigint;
  shardsByHeir: Record<string, number>;
  shardTotal: number;
  /** total - denomination * shardTotal. Never silently dropped: the caller must show it. */
  remainder: bigint;
}

/** Standard denominations per token, in base units (7 decimals). Only these are used, never unique amounts. */
export const XLM_DENOMINATIONS: bigint[] = [10n, 50n, 100n, 500n, 1000n, 5000n].map((x) => x * 10_000_000n);
export const EURC_DENOMINATIONS: bigint[] = [10n, 50n, 100n, 500n, 1000n, 5000n].map((x) => x * 10_000_000n);

/**
 * Choose the denomination (from the allowed set) with the smallest remainder where every heir gets at
 * least one shard; ties go to the larger denomination (fewer shards, less rent). Shards per heir are
 * floor(share / denomination).
 */
export function splitShards(total: bigint, allocations: Allocation[], denominations: bigint[]): SplitResult {
  if (total <= 0n) throw new Error("total must be positive");
  if (allocations.length === 0) throw new Error("need at least one heir");
  if (allocations.reduce((a, x) => a + x.bps, 0) !== 10_000) throw new Error("allocations must sum to 10000 bps");
  if (allocations.some((a) => !Number.isInteger(a.bps) || a.bps <= 0)) throw new Error("each allocation needs a positive integer bps");
  let best: SplitResult | null = null;
  for (const d of [...denominations].sort((a, b) => (a < b ? 1 : a > b ? -1 : 0))) {
    const shardsByHeir: Record<string, number> = {};
    let n = 0;
    for (const a of allocations) {
      const c = Number((total * BigInt(a.bps)) / 10_000n / d);
      shardsByHeir[a.id] = c;
      n += c;
    }
    if (Object.values(shardsByHeir).some((c) => c < 1)) continue;
    const r: SplitResult = { denomination: d, shardsByHeir, shardTotal: n, remainder: total - d * BigInt(n) };
    if (!best || r.remainder < best.remainder) best = r;
  }
  if (!best) throw new Error("no allowed denomination gives every heir at least one shard; add funds or lower the denomination set");
  return best;
}

/**
 * Pool deposit that covers the shards plus fees but is NOT equal to the total inheritance, so the
 * deposit does not name the plan. The spare is a random multiple of a small step.
 */
export function suggestDeposit(shardTotalAmount: bigint, shardCount: number, perOperationFee: bigint, spareStep: bigint, rng: Rng): bigint {
  const fees = perOperationFee * BigInt(shardCount + 1); // withdrawals + the deposit itself
  const spare = spareStep * BigInt(1 + Math.floor(rng() * 3));
  return shardTotalAmount + fees + spare;
}

export type Rng = () => number;
