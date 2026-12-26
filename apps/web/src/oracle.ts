import { nativeToScVal, xdr } from "@stellar/stellar-sdk";
import type { PriceFeed } from "@heirline/core";
import type { Chain } from "@heirline/relayer";

/**
 * Reads `lastprice(Asset::Other(symbol))` from a SEP-40 oracle contract (Reflector is one). Price is divided by the
 * contract's `decimals()`. NOT yet checked against a live feed in this project: the contract id must be supplied by the
 * user (see the oracle list at https://developers.stellar.org/docs/data/oracles/oracle-providers), and the report says
 * which feeds were used.
 */
export class Sep40Feed implements PriceFeed {
  constructor(readonly name: string, private readonly chain: Chain, private readonly contractId: string, private readonly symbol = "XLM") {}
  async read() {
    const asset = xdr.ScVal.scvVec([xdr.ScVal.scvSymbol("Other"), nativeToScVal(this.symbol, { type: "symbol" })]);
    const [last, decimals] = await Promise.all([this.chain.read(this.contractId, "lastprice", [asset]), this.chain.read(this.contractId, "decimals", [])]);
    if (!last) throw new Error(`${this.name} has no price for ${this.symbol}`);
    const { price, timestamp } = last as { price: bigint; timestamp: bigint };
    return { price: Number(price) / 10 ** Number(decimals), updatedAt: Number(timestamp) };
  }
}
