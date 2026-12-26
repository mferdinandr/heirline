import { InsufficientPrivateBalance, LinkWarningRequired, parseAmount } from "@heirline/pool-adapter";
import { CliError, need, str, type Parsed } from "../args.js";
import type { Ctx } from "../ctx.js";
import { xlm } from "../estimate.js";

export const LINK_WARNING =
  "WARNING: withdrawing straight to a wallet you own links that wallet to your pool deposit, which undoes the privacy the pool gives you. Only continue if you accept this.";

/** `pool withdraw`: take private balance back out. Sending it to one of your own wallets needs --acknowledge-link. */
export async function poolWithdraw(c: Ctx, p: Parsed) {
  if (c.networkName !== "testnet") throw new CliError("the private pool exists on testnet only");
  const to = need(p.flags, "to");
  const amount = parseAmount(need(p.flags, "amount"));
  const wallets = (str(p.flags, "owner-wallets") ?? "").split(",").filter(Boolean);
  const pool = c.pool();
  try {
    const r = await pool.withdrawTo(to, amount, { ownerAddresses: wallets, acknowledgeLink: p.flags["acknowledge-link"] === true });
    c.out.line(`${pool.isMock ? "MOCK: " : ""}withdrew ${xlm(amount)} XLM to ${to}. tx ${r.txHash}. Pool balance left: ${xlm(r.remaining)} XLM`);
    c.out.result({ ok: true, tx: r.txHash, remaining: r.remaining });
  } catch (e) {
    if (e instanceof LinkWarningRequired) {
      c.out.line(LINK_WARNING);
      throw new CliError("nothing was sent. Re-run with --acknowledge-link to accept the linking.");
    }
    if (e instanceof InsufficientPrivateBalance) throw new CliError(e.message);
    throw e;
  }
}
