import { existsSync, readFileSync, writeFileSync } from "node:fs";
import type { Alert, Notifier } from "./notify.js";

export interface ShardConfig {
  address: string;
  label?: string;
  contacts: { owner: string[]; guardians: string[] };
}

export interface VaultView {
  last_seen: number;
  period: number;
  claim_opened_at: number | null;
}

/** What the keeper may do on chain. Deliberately tiny: read, and `refresh`. Nothing else exists here. */
export interface KeeperChain {
  view(shard: string): Promise<VaultView>;
  ttlLedgers(shard: string): Promise<number>;
  refresh(shard: string): Promise<string>;
}

export interface KeeperOptions {
  chain: KeeperChain;
  notifier: Notifier;
  now: () => number; // unix seconds
  leadSeconds: number;
  /** Refresh when fewer than this many ledgers remain. The contract only extends below its own 14 day threshold. */
  refreshBelowLedgers: number;
  dryRun?: boolean;
  log?: (s: string) => void;
  stateFile?: string;
}

export interface RunReport {
  alerts: Alert[];
  refreshed: { shard: string; txHash: string }[];
  errors: { shard: string; error: string }[];
}

export const DAY_LEDGERS = 17_280;

export class Keeper {
  private seen = new Set<string>();
  constructor(private readonly o: KeeperOptions) {
    if (o.stateFile && existsSync(o.stateFile)) this.seen = new Set(JSON.parse(readFileSync(o.stateFile, "utf8")) as string[]);
  }
  private remember(key: string) {
    this.seen.add(key);
    if (this.o.stateFile && !this.o.dryRun) writeFileSync(this.o.stateFile, JSON.stringify([...this.seen]));
  }

  /** One pass over all shards. Safe to call repeatedly: every alert is sent once per window. */
  async runOnce(shards: ShardConfig[]): Promise<RunReport> {
    const report: RunReport = { alerts: [], refreshed: [], errors: [] };
    const log = this.o.log ?? (() => undefined);
    const now = this.o.now();
    for (const sh of shards) {
      try {
        const v = await this.o.chain.view(sh.address);
        const due = v.last_seen + v.period;
        const name = sh.label ?? sh.address;
        const plan: { key: string; alert: Alert }[] = [];
        if (v.claim_opened_at !== null) {
          plan.push({
            key: `claim:${sh.address}:${v.claim_opened_at}`,
            alert: { kind: "claim_opened", shard: sh.address, to: [...sh.contacts.owner, ...sh.contacts.guardians], message: `A claim was opened on ${name}. Check in now to cancel it, or guardians may delay it.` },
          });
        } else if (now >= due) {
          plan.push({ key: `overdue:${sh.address}:${v.last_seen}`, alert: { kind: "overdue", shard: sh.address, to: sh.contacts.owner, dueAt: due, message: `${name} is past its check-in time. An heir may open a claim. Check in now.` } });
        } else if (due - now <= this.o.leadSeconds) {
          plan.push({ key: `reminder:${sh.address}:${v.last_seen}`, alert: { kind: "reminder", shard: sh.address, to: sh.contacts.owner, dueAt: due, message: `${name} needs a check-in within ${Math.ceil((due - now) / 60)} minutes.` } });
        }
        for (const p of plan) {
          if (this.seen.has(p.key)) continue;
          report.alerts.push(p.alert);
          if (this.o.dryRun) log(`[dry-run] would send ${p.alert.kind} for ${sh.address}`);
          else await this.o.notifier.send(p.alert);
          this.remember(p.key);
        }
        const ttl = await this.o.chain.ttlLedgers(sh.address);
        if (ttl < this.o.refreshBelowLedgers) {
          if (this.o.dryRun) {
            log(`[dry-run] would refresh ${sh.address} (ttl ${ttl} ledgers)`);
            report.refreshed.push({ shard: sh.address, txHash: "dry-run" });
          } else {
            report.refreshed.push({ shard: sh.address, txHash: await this.o.chain.refresh(sh.address) });
          }
        }
      } catch (e) {
        report.errors.push({ shard: sh.address, error: (e as Error).message });
      }
    }
    return report;
  }
}
