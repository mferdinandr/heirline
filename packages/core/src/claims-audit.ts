import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { BANNED_CLAIMS } from "./copy-lint.js";

/** Public-facing files only. AGENTS.md, CLAUDE.md and openspec/ quote the banned words on purpose, so they are not audited. */
export function auditTargets(root: string): string[] {
  const out: string[] = [join(root, "README.md")];
  const walk = (dir: string, ok: (f: string) => boolean) => {
    for (const name of readdirSync(dir)) {
      if (name === "node_modules" || name.startsWith(".")) continue;
      const p = join(dir, name);
      if (statSync(p).isDirectory()) walk(p, ok);
      else if (ok(p) && !p.endsWith("wallet-bundle.js")) out.push(p); // generated third-party bundle
    }
  };
  walk(join(root, "docs"), (f) => f.endsWith(".md"));
  walk(join(root, "apps"), (f) => /README\.md$|\/public\/[^/]+\.(html|js)$/.test(f));
  return out;
}

export interface Finding { file: string; line: number; text: string; why: string }

/** Every banned phrase in `text`, with its line number. */
export function auditText(file: string, text: string): Finding[] {
  const found: Finding[] = [];
  text.split("\n").forEach((line, i) => {
    for (const { pattern, why } of BANNED_CLAIMS) if (pattern.test(line)) found.push({ file, line: i + 1, text: line.trim().slice(0, 160), why });
  });
  return found;
}

export function auditRepo(root: string): Finding[] {
  return auditTargets(root).flatMap((f) => auditText(relative(root, f), readFileSync(f, "utf8")));
}

export const README_SECTIONS = ["What it does", "Who it is for", "Status", "Limitations", "How to run", "Evidence", "Credits"];

/** Problems with the README structure; empty means it has every required heading, both credits and a one-command run. */
export function checkReadme(text: string): string[] {
  const problems: string[] = [];
  for (const h of README_SECTIONS) if (!new RegExp(`^## ${h}`, "m").test(text)) problems.push(`missing section "${h}"`);
  if (!/Stellar Private Payments/.test(text) || !/Nethermind/.test(text)) problems.push("missing credit: Stellar Private Payments by Nethermind");
  if (!/Lattice Will/.test(text)) problems.push("missing credit: Lattice Will");
  if (!/make demo-offline/.test(text)) problems.push("How to run has no one-command start");
  for (const word of ["MOCK", "DEMO", "unaudited"]) if (!new RegExp(word, "i").test(text)) problems.push(`README never says "${word}"`);
  return problems;
}
