import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { CliError } from "./args.js";

export const CLI_PLAN_VERSION = 1 as const;

export interface PlanShard {
  /** Global shard number: selects the owner key (owner key #n). */
  ownerIndex: number;
  /** Position inside the heir's own seed: selects the heir key. */
  heirIndex: number;
  commitmentHex?: string;
  address?: string;
  createTx?: string;
  fundedTx?: string;
}

export interface PlanHeir {
  id: string;
  bps: number;
  shards: PlanShard[];
  inviteId?: string;
}

/** Local owner file. Holds heir labels and shard addresses (private to the owner), but never any key. */
export interface CliPlan {
  version: typeof CLI_PLAN_VERSION;
  network: string;
  demo: boolean;
  token: "XLM";
  denomination: string; // stroops
  total: string; // stroops
  remainder: string; // stroops
  period: number;
  grace: number;
  heirs: PlanHeir[];
}

export function savePlan(path: string, plan: CliPlan): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify(plan, null, 2));
}

export function loadPlan(path: string): CliPlan {
  if (!existsSync(path)) throw new CliError(`no plan at ${path}; run \`plan create\` first`);
  const p = JSON.parse(readFileSync(path, "utf8")) as CliPlan;
  if (p.version !== CLI_PLAN_VERSION) throw new CliError(`unsupported plan version ${String(p.version)}`);
  return p;
}

export const allShards = (p: CliPlan) => p.heirs.flatMap((h) => h.shards.map((s) => ({ heir: h, shard: s })));
