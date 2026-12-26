import { readFileSync } from "node:fs";
import { bytesToHex } from "@noble/hashes/utils.js";
import { parsePackage, verifyShards, type ShardEntry } from "@heirline/core";
import { str, type Parsed } from "../args.js";
import { planPath, type Ctx } from "../ctx.js";
import { allShards, loadPlan } from "../plan-state.js";

/** `inspect`: read each shard from the chain and compare its heir commitment with what the plan or package says. Read-only. */
export async function inspect(c: Ctx, p: Parsed) {
  const pkgFile = str(p.flags, "package");
  const entries: ShardEntry[] = pkgFile
    ? parsePackage(readFileSync(pkgFile, "utf8")).shards
    : allShards(loadPlan(planPath(c))).filter(({ shard }) => shard.address && shard.commitmentHex).map(({ shard }) => ({ index: shard.ownerIndex, address: shard.address!, saltHex: "", commitmentHex: shard.commitmentHex! }));
  const checks = await verifyShards(entries, { heirCommit: async (a) => (await c.reader.readState(a).catch(() => null))?.heir_commit ?? null });
  const rows: Record<string, unknown>[] = [];
  for (const e of entries) {
    const st = await c.reader.readState(e.address).catch(() => null);
    const ok = checks.find((x) => x.address === e.address)!;
    rows.push({ index: e.index, address: e.address, commitmentMatches: ok.ok, reason: ok.reason, nonce: st?.nonce, lastSeen: st?.last_seen, ownerHash: st ? bytesToHex(st.owner_hash).slice(0, 16) + "..." : undefined });
    c.out.line(`shard ${e.index} ${e.address}: ${ok.ok ? "commitment matches chain" : `PROBLEM (${ok.reason})`}${st ? `, last_seen ${st.last_seen}, nonce ${st.nonce}` : ""}`);
  }
  c.out.result({ ok: checks.every((x) => x.ok), shards: rows });
}
