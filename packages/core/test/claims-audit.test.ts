import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { auditRepo, auditText, checkReadme } from "../src/index.js";

const REPO = join(import.meta.dirname, "../../..");

describe("claims audit", () => {
  it("the real repo is clean and the README has every required section", () => {
    expect(auditRepo(REPO)).toEqual([]);
    expect(checkReadme(readFileSync(join(REPO, "README.md"), "utf8"))).toEqual([]);
  });
  it("a banned phrase fails the audit and names the line", () => {
    const root = mkdtempSync(join(tmpdir(), "audit-"));
    mkdirSync(join(root, "docs"));
    mkdirSync(join(root, "apps"));
    writeFileSync(join(root, "README.md"), "# x\n\nWe are the first on Stellar.\n");
    const f = auditRepo(root);
    expect(f).toHaveLength(1);
    expect(f[0]).toMatchObject({ file: "README.md", line: 3 });
    expect(auditText("a.md", "100% quantum-proof, mainnet ready")).toHaveLength(2);
  });
  it("README problems are reported", () => {
    expect(checkReadme("# x\n")).toEqual(expect.arrayContaining(['missing section "Limitations"', "missing credit: Lattice Will"]));
  });
  it("the licence file exists", () => {
    expect(readFileSync(join(REPO, "LICENSE"), "utf8")).toContain("MIT License");
  });
});
