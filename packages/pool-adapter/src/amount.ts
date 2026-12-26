const DECIMALS = 7;

/** "6.8 XLM" or "0.0001" -> base units. */
export function parseAmount(text: string): bigint {
  const m = text.trim().match(/^(-?)(\d+)(?:\.(\d+))?(?:\s+[A-Za-z0-9]+)?$/);
  if (!m) throw new Error(`cannot parse amount: ${text}`);
  const frac = (m[3] ?? "").padEnd(DECIMALS, "0");
  if (frac.length > DECIMALS) throw new Error(`too many decimals: ${text}`);
  const v = BigInt(m[2]) * 10n ** BigInt(DECIMALS) + BigInt(frac || "0");
  return m[1] ? -v : v;
}

/** base units -> "10" or "0.0001" (no trailing zeros), for the spp CLI. */
export function formatAmount(v: bigint): string {
  if (v < 0n) throw new Error("negative amount");
  const s = v.toString().padStart(DECIMALS + 1, "0");
  const whole = s.slice(0, -DECIMALS);
  const frac = s.slice(-DECIMALS).replace(/0+$/, "");
  return frac ? `${whole}.${frac}` : whole;
}
