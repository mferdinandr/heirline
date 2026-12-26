import { randomBytes } from "@noble/hashes/utils.js";
import { bytesToHex } from "@noble/hashes/utils.js";
import { jitterTimes } from "./queue.js";

export interface ProvisionOptions {
  relayerUrl: string;
  ownerHash: string; // hex
  commitments: { index: number; heirCommit: string }[];
  period: number;
  grace: number;
  /** Spread creation over this many seconds, in random order. */
  windowSeconds: number;
  fetch?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
  now?: () => number;
  rng?: () => number;
}

export interface ProvisionedShard {
  index: number;
  shard: string;
  txHash: string;
}

/**
 * Creates one empty shard per commitment through the relayer, in random order at distinct random times.
 * Each shard gets its own random factory salt so addresses cannot be enumerated.
 */
export async function provisionShards(o: ProvisionOptions): Promise<ProvisionedShard[]> {
  const f = o.fetch ?? fetch;
  const sleep = o.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const now = o.now ?? Date.now;
  const rng = o.rng ?? Math.random;
  const order = [...o.commitments].sort(() => rng() - 0.5);
  const start = now();
  const times = jitterTimes(order.length, start, o.windowSeconds, rng);
  const out: ProvisionedShard[] = [];
  for (let i = 0; i < order.length; i++) {
    await sleep(Math.max(0, times[i] - now()));
    const res = await f(`${o.relayerUrl}/shard`, {
      method: "POST",
      body: JSON.stringify({ salt: bytesToHex(randomBytes(32)), owner_hash: o.ownerHash, heir_commit: order[i].heirCommit, period: String(o.period), grace: String(o.grace) }),
    });
    const body = (await res.json()) as { hash?: string; shard?: string; message?: string };
    if (!res.ok || !body.shard || !body.hash) throw new Error(`shard ${order[i].index} failed: ${body.message ?? res.status}`);
    out.push({ index: order[i].index, shard: body.shard, txHash: body.hash });
  }
  return out.sort((a, b) => a.index - b.index);
}
