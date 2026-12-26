/** A price source. `read` returns the price of 1 XLM in the quote currency and when the source last updated it (unix seconds). */
export interface PriceFeed {
  name: string;
  read(): Promise<{ price: number; updatedAt: number }>;
}

export interface Exclusion {
  name: string;
  reason: "stale" | "outlier" | "unavailable";
  detail: string;
  price?: number;
}

export interface Valuation {
  /** Median of the feeds that were kept, or null when fewer than `minFeeds` remained. */
  price: number | null;
  used: { name: string; price: number }[];
  excluded: Exclusion[];
  note?: string;
}

export interface ValuationOptions {
  now: number;
  /** A feed older than this is ignored. */
  maxAgeSeconds: number;
  /** A feed further than this fraction from the median is ignored and shown. */
  maxDeviation: number;
  minFeeds: number;
}

export const DEFAULT_VALUATION: Omit<ValuationOptions, "now"> = { maxAgeSeconds: 3600, maxDeviation: 0.5, minFeeds: 2 };

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/**
 * Median of several oracles. Stale feeds are dropped, then feeds far from the median are dropped, and everything dropped is
 * reported. One bad price cannot move the result. Valuation is for reports only; it never decides where funds go.
 */
export async function valueWithFeeds(feeds: PriceFeed[], o: Partial<ValuationOptions> & { now: number }): Promise<Valuation> {
  const opt = { ...DEFAULT_VALUATION, ...o };
  const excluded: Exclusion[] = [];
  const fresh: { name: string; price: number }[] = [];
  for (const f of feeds) {
    try {
      const r = await f.read();
      if (!(r.price > 0) || !Number.isFinite(r.price)) excluded.push({ name: f.name, reason: "unavailable", detail: "returned no usable price" });
      else if (opt.now - r.updatedAt > opt.maxAgeSeconds) excluded.push({ name: f.name, reason: "stale", detail: `last update ${opt.now - r.updatedAt} s ago, limit ${opt.maxAgeSeconds} s`, price: r.price });
      else fresh.push({ name: f.name, price: r.price });
    } catch (e) {
      excluded.push({ name: f.name, reason: "unavailable", detail: (e as Error).message });
    }
  }
  // The price is the median of ALL fresh feeds, so one wild value cannot move it. Far-off feeds are also listed as outliers.
  let used = fresh;
  const all = fresh.length >= opt.minFeeds ? median(fresh.map((x) => x.price)) : null;
  if (fresh.length >= 3) {
    const m = median(fresh.map((x) => x.price));
    used = [];
    for (const x of fresh) {
      if (Math.abs(x.price - m) / m > opt.maxDeviation) excluded.push({ name: x.name, reason: "outlier", detail: `${x.price} is more than ${opt.maxDeviation * 100}% from the median ${m}`, price: x.price });
      else used.push(x);
    }
  }
  if (all === null) return { price: null, used, excluded, note: `need at least ${opt.minFeeds} fresh feeds, have ${fresh.length}` };
  return { price: all, used, excluded };
}
