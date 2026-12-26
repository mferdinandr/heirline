import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { formatAmount, parseAmount } from "./amount.js";
import {
  InsufficientPrivateBalance, LinkWarningRequired, type NoteInfo, type PoolAdapter, type TxResult, type WithdrawOptions, type WithdrawResult,
} from "./types.js";

export type Exec = (file: string, args: string[]) => Promise<string>;

const defaultExec: Exec = async (file, args) => {
  const { stdout, stderr } = await promisify(execFile)(file, args, { maxBuffer: 16 * 1024 * 1024, timeout: 15 * 60_000 });
  return `${stdout}\n${stderr}`;
};

export interface SppOptions {
  /** `stellar keys` alias that owns the notes. */
  account: string;
  /** Separate fee payer / relayer alias (spp --sign-as). */
  signAs?: string;
  /** Pool contract id (non-GVK pool). */
  pool: string;
  bin?: string;
  exec?: Exec;
}

export function parseTxHash(out: string): string {
  const m = out.match(/tx_hash:\s*([0-9a-f]{64})/);
  if (!m) throw new Error(`no tx_hash in spp output: ${out.slice(-300)}`);
  return m[1];
}

/** Notes section of `spp notes` for one pool. */
export function parseNotes(out: string, pool: string): NoteInfo[] {
  const notes: NoteInfo[] = [];
  for (const block of out.split(/\n(?=commitment:)/)) {
    const c = block.match(/commitment:\s*(0x[0-9a-f]+)/);
    if (!c || !block.includes(`pool: ${pool}`)) continue;
    const a = block.match(/amount:\s*([\d.]+)\s*\w*/);
    const s = block.match(/status:\s*(unspent|spent)/);
    if (!a || !s) continue;
    notes.push({ commitment: c[1], amount: parseAmount(a[1]), status: s[1] as "unspent" | "spent" });
  }
  return notes;
}

/** `pool_fee: 0.1 XLM` of the given pool in `spp overview`. */
export function parsePoolFee(out: string, pool: string): bigint {
  const i = out.indexOf(`pool: ${pool}`);
  if (i < 0) throw new Error(`pool ${pool} not in spp overview`);
  const m = out.slice(i).match(/pool_fee:\s*([\d.]+)/);
  if (!m) throw new Error("pool_fee not found");
  return parseAmount(m[1]);
}

/** Wraps the official `spp` CLI (Stellar Private Payments, Nethermind). Proofs run on this machine. */
export class SppCliAdapter implements PoolAdapter {
  readonly isMock = false;
  private readonly exec: Exec;
  private readonly bin: string;

  constructor(private readonly o: SppOptions) {
    this.exec = o.exec ?? defaultExec;
    this.bin = o.bin ?? process.env.SPP_BIN ?? "spp";
  }

  private run(sub: string[]): Promise<string> {
    const base = ["--account", this.o.account, ...(this.o.signAs ? ["--sign-as", this.o.signAs] : [])];
    return this.exec(this.bin, [...base, ...sub]);
  }

  async poolFee() {
    return parsePoolFee(await this.run(["overview"]), this.o.pool);
  }
  async scan(): Promise<NoteInfo[]> {
    return parseNotes(await this.run(["notes"]), this.o.pool);
  }
  async balance() {
    return (await this.scan()).filter((n) => n.status === "unspent").reduce((a, n) => a + n.amount, 0n);
  }
  async deposit(amount: bigint): Promise<TxResult> {
    return { txHash: parseTxHash(await this.run(["deposit", this.o.pool, formatAmount(amount)])) };
  }
  async withdrawTo(shard: string, amount: bigint, opts: WithdrawOptions = {}): Promise<WithdrawResult> {
    if (opts.ownerAddresses?.includes(shard) && !opts.acknowledgeLink) throw new LinkWarningRequired();
    // sequential on purpose: spp locks its local database, so two calls at once fail
    const fee = await this.poolFee();
    const have = await this.balance();
    if (amount + fee > have) throw new InsufficientPrivateBalance(amount + fee, have); // fail before proof generation
    const txHash = parseTxHash(await this.run(["withdraw", this.o.pool, formatAmount(amount), "--to", shard]));
    return { txHash, remaining: await this.balance() };
  }
}
