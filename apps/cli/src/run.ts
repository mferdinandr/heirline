import { CliError, type Parsed } from "./args.js";
import { claimFinish, claimOpen, heirCommitment, shardSetHeir, spendHeir } from "./commands/heir.js";
import { fund } from "./commands/fund.js";
import { inspect } from "./commands/inspect.js";
import { inviteAccept, inviteCollect, inviteCreate } from "./commands/invite.js";
import { keysBackup, keysInit } from "./commands/keys.js";
import { checkIn, spendOwner } from "./commands/owner.js";
import { reassign, shardsAdd } from "./commands/changes.js";
import { poolWithdraw } from "./commands/pool.js";
import { recover, scan } from "./commands/recover.js";
import { packageExport, planCreate } from "./commands/plan.js";
import type { Ctx } from "./ctx.js";

export const HELP = `heirline <command>
  keys init|backup [--role owner|heir] [--words-file f]
  plan create --total 100 --heirs alice:60,bob:40 [--demo] [--denominations 1,5] [--yes]
  invite --heir alice            invite accept <link>        invite collect [--yes]
  fund [--yes] [--pool mock]     check-in      inspect [--package f]
  package export --heir alice --out f
  heir change --from alice --to carol [--count n]     split change --from A --to B --count n     shards add --heir alice --count n
  heir commitment --index n      shard set-heir --package f --shard <C...> --commit <64 hex>
  recover --role owner|heir --words-file f      scan [--role heir|owner] [--out f]      pool withdraw --to G... --amount 1 [--owner-wallets G..] [--acknowledge-link]
  claim open|finish --package f [--shard n]     spend --shard <C...> --token C... --to G... --amount stroops [--as heir --package f]
flags: --home dir  --json  --verbose  --relayer url  --network testnet  --demo
env: HEIRLINE_PASSPHRASE (required for keys), HEIRLINE_FEE_PAYER_SECRET (direct submission), HEIRLINE_READ_ACCOUNT`;

/** Dispatch. Two-word commands first. */
export async function run(c: Ctx, p: Parsed): Promise<void> {
  const [a, b] = p.positionals;
  c.out.banner();
  const key = ["keys", "plan", "claim", "package", "heir", "split", "shards", "shard", "pool"].includes(a ?? "") || (a === "invite" && ["accept", "collect"].includes(b ?? "")) ? `${a} ${b}` : a;
  switch (key) {
    case "keys init": return keysInit(c, p);
    case "keys backup": return keysBackup(c, p);
    case "plan create": return planCreate(c, p);
    case "package export": return packageExport(c, p);
    case "heir change": case "split change": return reassign(c, p);
    case "heir commitment": return heirCommitment(c, p);
    case "shard set-heir": return shardSetHeir(c, p);
    case "shards add": return shardsAdd(c, p);
    case "recover": return recover(c, p);
    case "scan": return scan(c, p);
    case "pool withdraw": return poolWithdraw(c, p);
    case "invite": return inviteCreate(c, p);
    case "invite accept": return inviteAccept(c, p);
    case "invite collect": return inviteCollect(c, p);
    case "fund": return fund(c, p);
    case "check-in": return checkIn(c, p);
    case "claim open": return claimOpen(c, p);
    case "claim finish": return claimFinish(c, p);
    case "spend": return p.flags.as === "heir" ? spendHeir(c, p) : spendOwner(c, p);
    case "inspect": return inspect(c, p);
    case undefined: case "help": c.out.line(HELP); return;
    default: throw new CliError(`unknown command "${p.positionals.join(" ")}"\n${HELP}`);
  }
}
