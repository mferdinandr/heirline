import type { VaultState } from "@heirline/relayer";

export type Who = "owner" | "alice" | "bob";

/** Everything a scenario may touch. Scenarios use only this, so the same nine run offline and on testnet. */
export interface World {
  mode: "offline" | "testnet";
  /** Always printed: tells the reader which parts are DEMO timers, MOCK, or testnet-only. */
  labels: string[];
  /** Runs one CLI command as that person and returns what it printed. Throws the CLI's error on failure. */
  cli(who: Who, ...argv: string[]): Promise<string>;
  /** Moves time forward: instantly on the mock chain, by really waiting on testnet. */
  advance(seconds: number): Promise<void>;
  state(shard: string): Promise<VaultState>;
  balance(shard: string): Promise<bigint>;
  home(who: Who): string;
  nativeToken: string;
  /** Any valid account to receive a spend. */
  destination(): string;
  /** Tx hashes seen so far, with the scenario step that produced them. */
  hashes: { what: string; shard?: string; hash: string }[];
  /** Free text the runner prints under the scenario (e.g. what stays manual). */
  note(text: string): void;
  close(): Promise<void> | void;
}

export interface Scenario {
  id: number;
  name: string;
  run(w: World, s: Shared): Promise<void>;
}

/** State handed from one scenario to the next (the nine tell one story). */
export interface Shared {
  shards: { alice: string[]; bob: string[] };
  ownerHashAtStart: Record<string, string>;
}
