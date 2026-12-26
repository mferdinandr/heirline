/**
 * Claims the project must never make (see AGENTS.md "Banned wording"). Used to lint UI strings, README and docs
 * that face judges or users. Each entry has a short reason so a failing test explains itself.
 */
export const BANNED_CLAIMS: { pattern: RegExp; why: string }[] = [
  { pattern: /first on stellar/i, why: "unverifiable; say what was not found instead" },
  { pattern: /quantum[- ]proof/i, why: "overclaims; say ML-DSA quantum-resistant signatures" },
  { pattern: /\banonymous(ly)?\b/i, why: "pool gives unlinkability at best, not anonymity" },
  { pattern: /untraceable/i, why: "overclaim" },
  { pattern: /\bmixer\b/i, why: "wrong and risky wording" },
  { pattern: /\bour pool\b/i, why: "the pool is Stellar Private Payments by Nethermind" },
  { pattern: /mainnet[- ]ready/i, why: "the pool is testnet-only and unaudited" },
  { pattern: /guaranteed (to be )?secure/i, why: "nothing here is audited" },
  { pattern: /replaces? (a|your) will/i, why: "not a legal instrument" },
];

/** Returns one message per banned phrase found in `text`. Empty means clean. */
export function lintCopy(text: string): string[] {
  return BANNED_CLAIMS.flatMap(({ pattern, why }) => {
    const m = text.match(pattern);
    return m ? [`"${m[0]}" (${why})`] : [];
  });
}
