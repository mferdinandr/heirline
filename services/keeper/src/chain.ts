import { Chain } from "@heirline/relayer";
import type { KeeperChain, VaultView } from "./keeper.js";

/** Reads through RPC and sends ONLY `refresh`, through a relayer (or direct fee payer). Nothing else can be sent from here. */
export function relayerKeeperChain(chain: Chain, relayerUrl: string, f: typeof fetch = fetch): KeeperChain {
  return {
    async view(shard): Promise<VaultView> {
      const s = (await chain.read(shard, "state")) as Record<string, unknown>;
      return { last_seen: Number(s.last_seen), period: Number(s.period), claim_opened_at: s.claim_opened_at == null ? null : Number(s.claim_opened_at) };
    },
    ttlLedgers: (shard) => chain.instanceTtlLedgers(shard),
    async refresh(shard) {
      const r = await f(`${relayerUrl}/submit`, { method: "POST", body: JSON.stringify({ vault: shard, method: "refresh", params: {} }) });
      const body = (await r.json()) as { txHash?: string; message?: string };
      if (!r.ok || !body.txHash) throw new Error(`refresh failed: ${body.message ?? r.status}`);
      return body.txHash;
    },
  };
}
