import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Rng } from "@heirline/core";
import type { PoolAdapter } from "@heirline/pool-adapter";
import type { Parsed } from "./args.js";
import type { Ctx, Reader, Submitter } from "./ctx.js";
import { Out, type OutOptions } from "./out.js";

/** Build a Ctx from ready-made parts (fakes for demos and UI tests, or any custom wiring). Adds the DEMO label from flags or the saved plan. */
export function buildCtxFromParts(o: {
  parsed: Parsed;
  env: Record<string, string | undefined>;
  home: string;
  relayerUrl?: string;
  submitter: Submitter;
  reader: Reader;
  pool: () => PoolAdapter;
  rng: Rng;
  sleep: (ms: number) => Promise<void>;
  networkName: string;
  /** Labels shown before DEMO/MOCK-pool labels. Defaults to the network name. */
  baseLabels?: string[];
  out?: Partial<OutOptions>;
  factory?: string;
  nativeToken?: string;
  now?: () => number;
}): Ctx {
  const planFile = join(o.home, "plan.json");
  const demo = o.parsed.flags.demo === true || (existsSync(planFile) && (JSON.parse(readFileSync(planFile, "utf8")) as { demo?: boolean }).demo === true);
  const labels = [...(o.baseLabels ?? [o.networkName]), ...(demo ? ["DEMO timers (short on purpose)"] : []), ...(o.pool().isMock ? ["MOCK pool (no real funds)"] : [])];
  const out = new Out({ json: o.parsed.flags.json === true, labels, verbose: o.parsed.flags.verbose === true, ...o.out });
  return {
    home: o.home, out, env: o.env, now: o.now ?? (() => Math.floor(Date.now() / 1000)), rng: o.rng, sleep: o.sleep,
    networkPassphrase: "Test SDF Network ; September 2015", networkName: o.networkName, relayerUrl: o.relayerUrl,
    submitter: o.submitter, reader: o.reader, pool: o.pool, fetch, factory: o.factory, nativeToken: o.nativeToken,
  };
}
