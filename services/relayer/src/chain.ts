import { Address, Contract, Keypair, nativeToScVal, rpc, scValToNative, TransactionBuilder, xdr as xdrLib, type xdr } from "@stellar/stellar-sdk";
import { callArgs } from "@heirline/core";
import type { SubmitRequest, VaultState } from "./policy.js";

export class ChainError extends Error {}

/** Talks to Soroban RPC. The keypair is a FEE PAYER only: it has no authority over any vault. */
export class Chain {
  private readonly server: rpc.Server;
  private readonly payerKey: string;
  private readonly payer?: Keypair;
  private lock: Promise<unknown> = Promise.resolve();
  /** `payer` may be a public key (G...) for read-only use, e.g. by an heir with no funds. Sending then throws. */
  constructor(readonly rpcUrl: string, readonly passphrase: string, payer: Keypair | string) {
    this.payerKey = typeof payer === "string" ? payer : payer.publicKey();
    this.payer = typeof payer === "string" ? undefined : payer;
    this.server = new rpc.Server(rpcUrl, { allowHttp: rpcUrl.startsWith("http://") });
  }
  get payerAddress(): string {
    return this.payerKey;
  }

  private async prepare(contractId: string, method: string, args: xdr.ScVal[]) {
    const account = await this.server.getAccount(this.payerKey);
    const tx = new TransactionBuilder(account, { fee: "1000000", networkPassphrase: this.passphrase })
      .addOperation(new Contract(contractId).call(method, ...args))
      .setTimeout(120)
      .build();
    const sim = await this.server.simulateTransaction(tx);
    if (rpc.Api.isSimulationError(sim)) throw new ChainError(`simulation failed: ${sim.error}`);
    return { tx, sim };
  }

  /** Read-only contract call (simulation, nothing is submitted or paid). */
  async read(contractId: string, method: string, args: xdr.ScVal[] = []): Promise<unknown> {
    const { sim } = await this.prepare(contractId, method, args);
    if (!rpc.Api.isSimulationSuccess(sim) || !sim.result) throw new ChainError(`no result from ${method}`);
    return scValToNative(sim.result.retval);
  }

  /** Ledgers left before the contract instance expires (about 5 s per ledger). */
  async instanceTtlLedgers(contractId: string): Promise<number> {
    const key = xdrLib.LedgerKey.contractData(
      new xdrLib.LedgerKeyContractData({ contract: new Address(contractId).toScAddress(), key: xdrLib.ScVal.scvLedgerKeyContractInstance(), durability: xdrLib.ContractDataDurability.persistent }),
    );
    const [res, latest] = await Promise.all([this.server.getLedgerEntries(key), this.server.getLatestLedger()]);
    const live = res.entries[0]?.liveUntilLedgerSeq;
    if (live === undefined) throw new ChainError("contract instance not found (expired or archived?)");
    return live - latest.sequence;
  }

  async readState(vault: string): Promise<VaultState> {
    const s = (await this.read(vault, "state")) as Record<string, unknown>;
    const b = (v: unknown) => (v ? new Uint8Array(v as Uint8Array) : null);
    return {
      nonce: BigInt(s.nonce as bigint),
      last_seen: BigInt(s.last_seen as bigint),
      owner_hash: b(s.owner_hash)!,
      heir_commit: b(s.heir_commit)!,
      guardian_commit: b(s.guardian_commit),
    };
  }

  /** Simulate, sign as fee payer, submit and wait. Calls run one at a time so sequence numbers never clash. */
  private send(contractId: string, method: string, args: xdr.ScVal[]): Promise<{ hash: string; ret?: xdr.ScVal }> {
    const run = async () => {
      const { tx, sim } = await this.prepare(contractId, method, args);
      const prepared = rpc.assembleTransaction(tx, sim).build();
      if (!this.payer) throw new ChainError("read-only chain: no fee payer configured");
      prepared.sign(this.payer);
      const sent = await this.server.sendTransaction(prepared);
      if (sent.status === "ERROR") throw new ChainError(`submit failed: ${JSON.stringify(sent.errorResult ?? sent.status)}`);
      const done = await this.server.pollTransaction(sent.hash, { attempts: 40 });
      if (done.status !== rpc.Api.GetTransactionStatus.SUCCESS) throw new ChainError(`transaction ${sent.hash} ended as ${done.status}`);
      return { hash: sent.hash, ret: done.returnValue };
    };
    const next = this.lock.then(run, run);
    this.lock = next.catch(() => undefined);
    return next;
  }

  async submitAction(req: SubmitRequest): Promise<string> {
    return (await this.send(req.vault, req.method, callArgs(req.method, req.params))).hash;
  }

  /** Deploy a shard through the factory. The factory call grants the caller no power over the shard. */
  async createShard(factory: string, p: { salt: Uint8Array; ownerHash: Uint8Array; heirCommit: Uint8Array; period: bigint; grace: bigint }): Promise<{ hash: string; shard: string }> {
    const bytes = (v: Uint8Array) => nativeToScVal(Buffer.from(v), { type: "bytes" });
    const { hash, ret } = await this.send(factory, "create_shard", [bytes(p.salt), bytes(p.ownerHash), bytes(p.heirCommit), nativeToScVal(p.period, { type: "u64" }), nativeToScVal(p.grace, { type: "u64" })]);
    if (!ret) throw new ChainError("factory returned no address");
    return { hash, shard: Address.fromScVal(ret).toString() };
  }
}
