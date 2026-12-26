// Runs against the real testnet pool with the real `spp` CLI. Needs: RUN_TESTNET=1, `spp` on PATH,
// funded `stellar keys` aliases (SPP_ACCOUNT, default heirline-dev; SPP_SIGN_AS optional), SPP_SHARD (a shard C... address).
import { describe, expect, it } from "vitest";
import { SppCliAdapter } from "../src/index.js";

const POOL = "CCVQ542UHTVJ7IMRH4A4X5IPPY5FTOHONQLFXBKRAOTSQBIIBW7RR3ZI"; // testnet XLM pool, non-GVK
const run = process.env.RUN_TESTNET === "1";

describe.skipIf(!run)("pool adapter on testnet (integration)", () => {
  const a = new SppCliAdapter({ account: process.env.SPP_ACCOUNT ?? "heirline-dev", signAs: process.env.SPP_SIGN_AS, pool: POOL });
  it("reads fee and recovers notes (including old ones via bootnode) (integration)", async () => {
    expect(await a.poolFee()).toBeGreaterThan(0n);
    expect((await a.scan()).length).toBeGreaterThan(0);
  }, 300_000);
  it("withdraws to a shard and reports the remaining balance (integration)", async () => {
    const shard = process.env.SPP_SHARD;
    if (!shard) throw new Error("set SPP_SHARD to a shard contract address");
    const before = await a.balance();
    const r = await a.withdrawTo(shard, 10_000_000n);
    expect(r.txHash).toMatch(/^[0-9a-f]{64}$/);
    expect(r.remaining).toBeLessThan(before);
    console.log("withdraw tx", r.txHash);
  }, 900_000);
});
