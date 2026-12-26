import {
  InsufficientPrivateBalance, LinkWarningRequired, MOCK_LABEL, type NoteInfo, type PoolAdapter, type TxResult, type WithdrawOptions, type WithdrawResult,
} from "./types.js";

/** In-memory pool for tests and offline demos. Every transaction hash is prefixed with MOCK. */
export class MockPoolAdapter implements PoolAdapter {
  readonly isMock = true;
  private private_ = 0n;
  private n = 0;
  readonly notes: NoteInfo[] = [];
  readonly withdrawals: { shard: string; amount: bigint }[] = [];

  /** `onWithdraw` lets a fake chain credit the shard, so demos can show balances. */
  constructor(private readonly fee: bigint = 1_000_000n, private readonly onWithdraw?: (shard: string, amount: bigint) => void) {}

  private hash(): string {
    return `${MOCK_LABEL}-${String(++this.n).padStart(8, "0")}`;
  }
  async poolFee() {
    return this.fee;
  }
  async deposit(amount: bigint): Promise<TxResult> {
    this.private_ += amount;
    this.notes.push({ commitment: `mock-note-${this.n}`, amount, status: "unspent" });
    return { txHash: this.hash() };
  }
  async balance() {
    return this.private_;
  }
  async withdrawTo(shard: string, amount: bigint, opts: WithdrawOptions = {}): Promise<WithdrawResult> {
    if (opts.ownerAddresses?.includes(shard) && !opts.acknowledgeLink) throw new LinkWarningRequired();
    const need = amount + this.fee;
    if (need > this.private_) throw new InsufficientPrivateBalance(need, this.private_);
    this.private_ -= need;
    this.withdrawals.push({ shard, amount });
    this.onWithdraw?.(shard, amount);
    return { txHash: this.hash(), remaining: this.private_ };
  }
  async scan() {
    return [...this.notes];
  }
}
