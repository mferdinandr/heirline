import { appendFileSync, readFileSync } from "node:fs";
import type { World } from "./world.js";

/** Appends one row per tx hash. Earlier rows are never read back or rewritten; the file only grows. */
export function appendEvidence(file: string, w: World, date = new Date().toISOString().slice(0, 10)): number {
  const existing = readFileSync(file, "utf8");
  const rows = w.hashes.map((h) => `| ${date} | testnet | demo: ${h.what.replace(/\|/g, "/")} | ${h.shard ?? ""} | ${h.hash} | DEMO timers; see docs/evidence.md header for how to check a hash |`);
  if (rows.length === 0) return 0;
  appendFileSync(file, (existing.endsWith("\n") ? "" : "\n") + rows.join("\n") + "\n");
  return rows.length;
}
