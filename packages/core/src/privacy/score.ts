export interface ScoreInput {
  poolDepositors: number; // distinct recent depositors visible in the pool
  shardCount: number;
  minGapMs: number; // smallest gap between this plan's withdrawals
  depositEqualsTotal: boolean;
  uniformDenomination: boolean;
  sameFeePayerForAllShards: boolean;
}

export interface ScoreResult {
  score: number; // 0..100, advisory only
  level: "low" | "medium" | "high";
  reasons: string[];
  warnings: string[];
}

/**
 * Advisory score. Relative wording only: it never says the plan is hidden or safe, because pool size and
 * patterns decide how hard linking is.
 */
export function privacyScore(i: ScoreInput): ScoreResult {
  let score = 50;
  const reasons: string[] = [];
  const warnings: string[] = [];
  if (i.poolDepositors < 20) { score -= 30; warnings.push(`Few depositors are using this pool (${i.poolDepositors}), so linking deposits to withdrawals is easier.`); }
  else if (i.poolDepositors >= 100) { score += 15; reasons.push("The pool has many depositors."); }
  if (i.depositEqualsTotal) { score -= 15; warnings.push("The deposit equals the total inheritance, which makes the pattern easy to spot."); }
  else { score += 10; reasons.push("The deposit differs from the total inheritance."); }
  if (!i.uniformDenomination) { score -= 15; warnings.push("Shard amounts are not uniform, which makes them easier to tell apart."); }
  else { score += 10; reasons.push("Shards use a standard denomination."); }
  if (i.minGapMs < 60_000) { score -= 15; warnings.push("Some actions are close together in time."); }
  else if (i.minGapMs >= 600_000) { score += 10; reasons.push("Actions are spread out in time."); }
  if (i.sameFeePayerForAllShards) { score -= 10; warnings.push("One fee payer pays for every shard, which links them."); }
  if (i.shardCount > 20) warnings.push("Many shards cost more rent and create more patterns.");
  score = Math.max(0, Math.min(100, score));
  const level = score < 40 ? "low" : score < 70 ? "medium" : "high";
  return { score, level, reasons, warnings };
}
