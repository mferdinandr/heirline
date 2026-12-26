import { describe, expect, it } from "vitest";
import { valueWithFeeds, type PriceFeed } from "../src/index.js";

const NOW = 1_000_000;
const feed = (name: string, price: number, age = 10): PriceFeed => ({ name, read: async () => ({ price, updatedAt: NOW - age }) });

describe("valuation (unit)", () => {
  it("feeds 1.0, 1.1, 5.0: median 1.1 of the kept feeds, outlier shown", async () => {
    const v = await valueWithFeeds([feed("a", 1.0), feed("b", 1.1), feed("c", 5.0)], { now: NOW });
    expect(v.excluded.map((e) => [e.name, e.reason])).toEqual([["c", "outlier"]]);
    expect(v.used.map((u) => u.name)).toEqual(["a", "b"]);
    expect(v.price).toBeCloseTo(1.1); // median of all three; the outlier is shown
  });
  it("three close feeds use the middle value", async () => {
    expect((await valueWithFeeds([feed("a", 1.0), feed("b", 1.1), feed("c", 1.2)], { now: NOW })).price).toBeCloseTo(1.1);
  });
  it("a stale feed is excluded and listed", async () => {
    const v = await valueWithFeeds([feed("a", 1.0), feed("b", 1.1), feed("old", 9, 7200)], { now: NOW, maxAgeSeconds: 3600 });
    expect(v.excluded).toMatchObject([{ name: "old", reason: "stale" }]);
    expect(v.price).toBeCloseTo(1.05); // median of the two fresh feeds
  });
  it("too few fresh feeds gives no price instead of a guess", async () => {
    const v = await valueWithFeeds([feed("a", 1.0), feed("old", 1, 9999)], { now: NOW });
    expect(v.price).toBeNull();
    expect(v.note).toMatch(/at least 2/);
  });
  it("a failing feed is reported, not fatal", async () => {
    const bad: PriceFeed = { name: "down", read: async () => { throw new Error("rpc down"); } };
    const v = await valueWithFeeds([feed("a", 1), feed("b", 1), bad], { now: NOW });
    expect(v.excluded).toMatchObject([{ name: "down", reason: "unavailable", detail: "rpc down" }]);
    expect(v.price).toBe(1);
  });
});
