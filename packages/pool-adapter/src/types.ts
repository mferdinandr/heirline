/** Amounts are bigint base units (7 decimals), same as Stellar token amounts. */
export interface TxResult {
  txHash: string;
}

export interface WithdrawResult extends TxResult {
  /** Private balance left in the pool after this withdrawal (the user must see funds not yet moved). */
  remaining: bigint;
}

export interface NoteInfo {
  commitment: string;
  amount: bigint;
  status: "unspent" | "spent";
}

export interface WithdrawOptions {
  /** The owner's own wallet address(es). Withdrawing to one of them links the shard to the owner. */
  ownerAddresses?: string[];
  /** Must be true to withdraw directly to an owner address. */
  acknowledgeLink?: boolean;
}

export class LinkWarningRequired extends Error {
  constructor() {
    super("LinkWarningRequired: withdrawing to your own wallet links that address to the pool deposit; pass acknowledgeLink to proceed");
  }
}

export class InsufficientPrivateBalance extends Error {
  constructor(need: bigint, have: bigint) {
    super(`insufficient private balance: need ${need} (amount plus pool fee), have ${have}`);
  }
}

export interface PoolAdapter {
  /** True for the in-memory mock. Every UI/CLI output must then print the MOCK label. */
  readonly isMock: boolean;
  /** Fee charged by the pool per deposit and per withdrawal. */
  poolFee(): Promise<bigint>;
  deposit(amount: bigint): Promise<TxResult>;
  /** Unspent private balance in this pool. */
  balance(): Promise<bigint>;
  /** Withdraw to a shard (C...) address. */
  withdrawTo(shard: string, amount: bigint, opts?: WithdrawOptions): Promise<WithdrawResult>;
  /** Sync with chain/bootnode and list notes. */
  scan(): Promise<NoteInfo[]>;
}

export const MOCK_LABEL = "MOCK";
