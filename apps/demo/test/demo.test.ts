import { appendFileSync, copyFileSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { appendEvidence } from "../src/evidence.js";
import { offlineWorld } from "../src/offline.js";
import { runSuite } from "../src/runner.js";
import { SCENARIOS } from "../src/scenarios.js";

describe("offline demo suite", () => {
  it("passes all nine scenarios and labels MOCK and DEMO", async () => {
    const w = await offlineWorld();
    const lines: string[] = [];
    try {
      const results = await runSuite(w, { log: (l) => lines.push(l) });
      expect(results.map((r) => `${r.id}:${r.pass ? "PASS" : r.error}`)).toEqual(SCENARIOS.map((s) => `${s.id}:PASS`));
      expect(SCENARIOS.length).toBe(9);
      const text = lines.join("\n");
      expect(text).toContain("MOCK");
      expect(text).toContain("DEMO");
      expect(w.hashes.length).toBeGreaterThan(0);
    } finally { await w.close(); }
  }, 120_000);

  it("reports which scenario failed and keeps going", async () => {
    const w = await offlineWorld();
    try {
      const orig = SCENARIOS[4].run;
      SCENARIOS[4].run = async () => { throw new Error("forced failure"); };
      const results = await runSuite(w, { log: () => undefined });
      SCENARIOS[4].run = orig;
      expect(results.filter((r) => !r.pass).map((r) => r.id)).toContain(5);
      expect(results.find((r) => r.id === 5)?.error).toBe("forced failure");
    } finally { await w.close(); }
  }, 120_000);
});

describe("evidence writer", () => {
  it("only appends: earlier rows stay byte for byte the same", () => {
    const file = join(mkdtempSync(join(tmpdir(), "ev-")), "evidence.md");
    writeFileSync(file, "| a | b |\n|---|---|\n| old row | x |\n");
    const before = readFileSync(file, "utf8");
    const n = appendEvidence(file, { hashes: [{ what: "check-in (owner)", shard: "CABC", hash: "ff00" }] } as never, "2026-12-26");
    expect(n).toBe(1);
    const after = readFileSync(file, "utf8");
    expect(after.startsWith(before)).toBe(true);
    expect(after).toContain("| 2026-12-26 | testnet | demo: check-in (owner) | CABC | ff00 |");
    void appendFileSync; void copyFileSync;
  });
});
