// Usage: tsx bin/claims-audit.ts <repo root>. Exits 1 and prints file:line for every banned phrase or README problem.
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { auditRepo, checkReadme } from "../src/claims-audit.js";

const root = resolve(process.argv[2] ?? ".");
const findings = auditRepo(root);
const problems = checkReadme(readFileSync(join(root, "README.md"), "utf8"));
for (const f of findings) console.error(`${f.file}:${f.line}: banned claim, ${f.why}\n    ${f.text}`);
for (const p of problems) console.error(`README.md: ${p}`);
if (findings.length || problems.length) process.exit(1);
console.log("claims audit OK");
