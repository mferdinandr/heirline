import { privacyScore, type ScoreResult, type SplitResult } from "@heirline/core";

/**
 * Testnet-measured numbers from docs/spikes/03 and the SPP pool. Mainnet prices differ and must be re-measured.
 * Amounts in stroops (7 decimals).
 */
export const COST = {
  createShard: 54_000n, // 0.0054 XLM per create_shard
  rentPer45Days: 34_000_000n, // about 3.4 XLM per shard per 45 days of storage life (keeper `refresh` repeats it)
  poolFeePerOp: 1_000_000n, // 0.1 XLM per deposit and per withdrawal
};

export interface Estimate {
  shards: number;
  creation: bigint;
  rentPer45Days: bigint;
  poolFees: bigint;
  upfront: bigint; // creation + rent for the first 45 days + pool fees
  score: ScoreResult;
}

export function estimate(split: SplitResult, opts: { poolDepositors: number; sameFeePayer: boolean; minGapMs: number }): Estimate {
  const n = split.shardTotal;
  const creation = COST.createShard * BigInt(n);
  const rentPer45Days = COST.rentPer45Days * BigInt(n);
  const poolFees = COST.poolFeePerOp * BigInt(n + 1);
  const score = privacyScore({
    poolDepositors: opts.poolDepositors,
    shardCount: n,
    minGapMs: opts.minGapMs,
    depositEqualsTotal: false, // the plan always adds fees and a random spare (suggestDeposit)
    uniformDenomination: true, // splitShards only uses one standard denomination
    sameFeePayerForAllShards: opts.sameFeePayer,
  });
  return { shards: n, creation, rentPer45Days, poolFees, upfront: creation + rentPer45Days + poolFees, score };
}

export const xlm = (v: bigint): string => {
  const s = v.toString().padStart(8, "0");
  return `${s.slice(0, -7)}.${s.slice(-7).replace(/0+$/, "") || "0"}`;
};
