#!/usr/bin/env node
// Usage: node scripts/abi-check.mjs <contract-dir> <wasm> [--update]
// Fails if any entry of <contract-dir>/abi.snapshot.json changed. New functions/types/cases may be added
// (enum and error cases are append-only). With --update, rewrites the snapshot (review the diff: additions only).
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const [dir, wasm, flag] = process.argv.slice(2);
const snapPath = `${dir}/abi.snapshot.json`;
const strip = (v) => JSON.parse(JSON.stringify(v, (k, x) => (k === "doc" || k === "lib" ? undefined : x)));
const out = execFileSync("stellar", ["contract", "info", "interface", "--wasm", wasm, "--output", "json"], { encoding: "utf8" });
const current = strip(JSON.parse(out.slice(out.indexOf("["))));
const keyOf = (e) => { const k = Object.keys(e)[0]; return `${k}:${e[k].name}`; };
const casesOf = (e) => { const b = e[Object.keys(e)[0]]; return b.cases ?? null; };

if (flag === "--update" || !existsSync(snapPath)) {
  writeFileSync(snapPath, JSON.stringify(current, null, 2) + "\n");
  console.log(`abi snapshot written: ${snapPath}`);
  process.exit(0);
}
const snap = JSON.parse(readFileSync(snapPath, "utf8"));
const cur = new Map(current.map((e) => [keyOf(e), e]));
const problems = [];
for (const e of snap) {
  const c = cur.get(keyOf(e));
  if (!c) { problems.push(`removed: ${keyOf(e)}`); continue; }
  const sc = casesOf(e), cc = casesOf(c);
  if (sc && cc) {
    // append-only cases
    if (JSON.stringify(cc.slice(0, sc.length)) !== JSON.stringify(sc)) problems.push(`changed existing cases: ${keyOf(e)}`);
  } else if (JSON.stringify(c) !== JSON.stringify(e)) problems.push(`changed: ${keyOf(e)}`);
}
if (problems.length) { console.error("ABI snapshot violated:\n  " + problems.join("\n  ")); process.exit(1); }
const added = current.filter((e) => !snap.some((s) => keyOf(s) === keyOf(e))).map(keyOf);
console.log(`abi ok (${snap.length} frozen entries${added.length ? `; new, not yet snapshotted: ${added.join(", ")}` : ""})`);
