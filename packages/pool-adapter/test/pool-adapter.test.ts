import { describe, expect, it } from "vitest";
import {
  formatAmount, InsufficientPrivateBalance, LinkWarningRequired, MockPoolAdapter, parseAmount, parseNotes, parsePoolFee, parseTxHash, SppCliAdapter, type Exec,
} from "../src/index.js";

const POOL = "CCVQ542UHTVJ7IMRH4A4X5IPPY5FTOHONQLFXBKRAOTSQBIIBW7RR3ZI";
const SHARD = "CDT42LKX2AVWSBOH3AFQXVIN3WDS6BOHNFUWJPN5GV3A6X2DASUTSCEV";
const HASH = "3d4b2509e0ace5987fdbbc9f5129fa0ad0949fde7dd8e5f596e5873a0db752b2";

const NOTES_OUT = `Notes
commitment: 0x28be
  pool: ${POOL} → https://x
  amount: 6.8 XLM
  status: unspent
  leaf_index: 514

commitment: 0x2379
  pool: ${POOL} → https://x
  amount: 7.9 XLM
  status: spent

commitment: 0xaaaa
  pool: CC3ON5MXB3BC6GIOUG55XKGZWOI6J7D62FROSO7ELUNPP6R2AQMJHLXZ → https://y
  amount: 99 EURC
  status: unspent
`;
const OVERVIEW_OUT = `Pools
pool: ${POOL} → https://x
  asset: XLM (native)
  pool_fee: 0.1 XLM
  smallest_deposit: 1 XLM
`;

describe("amounts", () => {
  it("parse and format round trip (unit)", () => {
    expect(parseAmount("6.8 XLM")).toBe(68_000_000n);
    expect(parseAmount("0.0000001")).toBe(1n);
    expect(formatAmount(100_000_000n)).toBe("10");
    expect(formatAmount(1_000n)).toBe("0.0001");
    expect(() => parseAmount("1.00000001")).toThrow();
  });
});

describe("mock adapter", () => {
  it("is labelled MOCK (unit)", async () => {
    const m = new MockPoolAdapter();
    expect(m.isMock).toBe(true);
    await m.deposit(100_000_000n);
    expect((await m.withdrawTo(SHARD, 20_000_000n)).txHash.startsWith("MOCK")).toBe(true);
  });
  it("tracks remaining balance and rejects overdraw before any action (unit)", async () => {
    const m = new MockPoolAdapter(1_000_000n);
    await m.deposit(30_000_000n);
    const r = await m.withdrawTo(SHARD, 10_000_000n);
    expect(r.remaining).toBe(19_000_000n);
    await expect(m.withdrawTo(SHARD, 50_000_000n)).rejects.toBeInstanceOf(InsufficientPrivateBalance);
    expect(m.withdrawals.length).toBe(1);
  });
  it("refuses a direct link to the owner wallet without acknowledgement (unit)", async () => {
    const m = new MockPoolAdapter();
    await m.deposit(100_000_000n);
    const opts = { ownerAddresses: ["GOWNER"] };
    await expect(m.withdrawTo("GOWNER", 10_000_000n, opts)).rejects.toBeInstanceOf(LinkWarningRequired);
    await expect(m.withdrawTo("GOWNER", 10_000_000n, { ...opts, acknowledgeLink: true })).resolves.toBeTruthy();
  });
});

describe("spp cli adapter (fake exec)", () => {
  const calls: string[][] = [];
  const exec: Exec = async (_f, a) => {
    calls.push(a);
    if (a.includes("notes")) return NOTES_OUT;
    if (a.includes("overview")) return OVERVIEW_OUT;
    return `Withdraw submitted\ntx_hash: ${HASH} → https://x\n`;
  };
  const adapter = () => new SppCliAdapter({ account: "owner", signAs: "relayer", pool: POOL, exec });

  it("parsers (unit)", () => {
    expect(parseTxHash(`tx_hash: ${HASH}`)).toBe(HASH);
    expect(parseNotes(NOTES_OUT, POOL).map((n) => [n.amount, n.status])).toEqual([[68_000_000n, "unspent"], [79_000_000n, "spent"]]);
    expect(parsePoolFee(OVERVIEW_OUT, POOL)).toBe(1_000_000n);
  });
  it("balance counts only unspent notes of this pool (unit)", async () => {
    expect(await adapter().balance()).toBe(68_000_000n);
  });
  it("withdraw passes --sign-as and --to, reports remaining (unit)", async () => {
    calls.length = 0;
    const r = await adapter().withdrawTo(SHARD, 10_000_000n);
    expect(r.txHash).toBe(HASH);
    const w = calls.find((c) => c.includes("withdraw"))!;
    expect(w).toEqual(["--account", "owner", "--sign-as", "relayer", "withdraw", POOL, "1", "--to", SHARD]);
  });
  it("insufficient balance fails before proof generation (unit)", async () => {
    calls.length = 0;
    await expect(adapter().withdrawTo(SHARD, 100_000_000n)).rejects.toBeInstanceOf(InsufficientPrivateBalance);
    expect(calls.some((c) => c.includes("withdraw"))).toBe(false);
  });
  it("link warning blocks before any spp call (unit)", async () => {
    calls.length = 0;
    await expect(adapter().withdrawTo("GOWNER", 10_000_000n, { ownerAddresses: ["GOWNER"] })).rejects.toBeInstanceOf(LinkWarningRequired);
    expect(calls.length).toBe(0);
  });
});
