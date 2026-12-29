import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { Keypair } from "@stellar/stellar-sdk";
import type { PriceFeed } from "@heirline/core";
import { Chain, createRelayer } from "@heirline/relayer";
import { Sep40Feed } from "./oracle.js";

const NETWORKS = JSON.parse(readFileSync(new URL("../../../config/networks.json", import.meta.url), "utf8")) as Record<string, { passphrase: string; rpcUrl: string; factory?: string }>;

/** Reflector-style SEP-40 oracle read on testnet by this project (CEX/DEX feed). Verified live with `lastprice(Other("XLM"))`. */
export const TESTNET_ORACLES = "Reflector external CEX/DEX=CCYOZJCOPG34LLQQ7N24YXBM7LL62R7ONMZ3G6WZAAYPB5OYKOMJRN63=XLM";

const alias = (name: string) => execFileSync("stellar", ["keys", "show", name], { encoding: "utf8" }).trim();

/**
 * Real testnet backing for the web app: an in-process relayer (so heirs without XLM can claim), SPP pool defaults, and live oracles.
 * Needs a funded testnet fee payer: HEIRLINE_RELAYER_SECRET, or the `stellar keys` alias HEIRLINE_RELAYER_ALIAS (default heirline-relayer).
 * HEIRLINE_ORACLES="name=contractId=SYMBOL;name2=contractId2=SYMBOL" overrides the oracle list.
 */
export async function createRealBackend(env: NodeJS.ProcessEnv) {
  const net = NETWORKS.testnet;
  const relayerAlias = env.HEIRLINE_RELAYER_ALIAS || env.HEIRLINE_SPP_SIGN_AS || "heirline-relayer";
  const secret = env.HEIRLINE_RELAYER_SECRET || alias(relayerAlias);
  const chain = new Chain(net.rpcUrl, net.passphrase, Keypair.fromSecret(secret));
  let relayerUrl = env.HEIRLINE_RELAYER;
  let close = () => {};
  if (!relayerUrl) {
    const { server } = createRelayer({ chain, factory: net.factory, network: "testnet" });
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
    relayerUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    close = () => void server.close();
  }
  const feeds = (): PriceFeed[] =>
    (env.HEIRLINE_ORACLES ?? TESTNET_ORACLES).split(";").filter(Boolean).map((e) => {
      const [name, id, symbol] = e.split("=");
      return new Sep40Feed(name, chain, id, symbol ?? "XLM");
    });
  const childEnv = {
    HEIRLINE_RELAYER: relayerUrl,
    HEIRLINE_SPP_ACCOUNT: env.HEIRLINE_SPP_ACCOUNT ?? "heirline-dev",
    HEIRLINE_SPP_SIGN_AS: env.HEIRLINE_SPP_SIGN_AS ?? relayerAlias,
  };
  return { relayerUrl, feeds, childEnv, close };
}
