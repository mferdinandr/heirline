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

  /**
   * Shard addresses announced by the factory's `shard_created` events within the last `lookbackLedgers`.
   * Public RPC keeps events for a limited time (days); older shards need an archive RPC or the plan package.
   */
  async listShards(factory: string, lookbackLedgers = 100_000): Promise<string[]> {
    const latest = (await this.server.getLatestLedger()).sequence;
    const filters = [{ type: "contract" as const, contractIds: [factory] }];
    const found: string[] = [];
    let cursor: string | undefined;
    // The RPC scans a bounded ledger window per call and may answer with no events but a newer cursor,
    // so keep going until the cursor stops advancing.
    for (let page = 0; page < 200; page++) {
      const res = await this.server.getEvents(cursor ? { cursor, filters, limit: 200 } : { startLedger: Math.max(1, latest - lookbackLedgers), filters, limit: 200 });
      for (const e of res.events) {
        const topic = e.topic.length ? scValToNative(e.topic[0]) : undefined;
        if (topic !== "shard_created") continue;
        const v = scValToNative(e.value) as unknown;
        const addr = typeof v === "string" ? v : (v as { shard?: string })?.shard;
        if (addr) found.push(addr);
      }
      if (!res.cursor || res.cursor === cursor) break;
      cursor = res.cursor;
    }
    return found;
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
      period: BigInt(s.period as bigint),
      grace: BigInt(s.grace as bigint),
      claim_opened_at: s.claim_opened_at == null ? null : BigInt(s.claim_opened_at as bigint),
      delay_used: BigInt((s.delay_used as bigint) ?? 0n),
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
