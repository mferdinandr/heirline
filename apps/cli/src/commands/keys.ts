import { existsSync, readFileSync } from "node:fs";
import { generateSeed, seedToWords, wordsToSeed } from "@heirline/core";
import { CliError, str, type Parsed } from "../args.js";
import { keyPath, loadRoleSeed, passphrase, type Ctx } from "../ctx.js";
import { saveSeed } from "../keystore.js";

const role = (f: Parsed["flags"]): "owner" | "heir" => {
  const r = str(f, "role") ?? "owner";
  if (r !== "owner" && r !== "heir") throw new CliError("--role must be owner or heir");
  return r;
};

/** `keys init` creates (or, with --words-file, imports) a seed and stores it encrypted. It prints no secret. */
export async function keysInit(c: Ctx, p: Parsed) {
  const r = role(p.flags);
  const wordsFile = str(p.flags, "words-file");
  const seed = wordsFile ? wordsToSeed(readFileSync(wordsFile, "utf8")) : generateSeed();
  c.out.guard(seed);
  c.out.guard(seedToWords(seed));
  saveSeed(keyPath(c, r), seed, passphrase(c));
  c.out.line(`${r} key stored encrypted at ${keyPath(c, r)}.`);
  c.out.line("Write down your 24 recovery words now: run `keys backup --role " + r + "`. Without them, a lost key file means lost access.");
  c.out.result({ ok: true, role: r, imported: Boolean(wordsFile), path: keyPath(c, r) });
}

/** `keys backup` is the only command that prints the recovery words, and only when asked. */
export async function keysBackup(c: Ctx, p: Parsed) {
  const r = role(p.flags);
  if (!existsSync(keyPath(c, r))) throw new CliError(`no ${r} key; run \`keys init --role ${r}\``);
  if (c.out.o.json) throw new CliError("keys backup does not support --json (secrets are never put in machine output)");
  const words = seedToWords(loadRoleSeed(c, r));
  c.out.line(`Recovery words for the ${r} key. Anyone with these words controls your ${r === "owner" ? "vaults" : "inheritance"}. Store them offline.`);
  c.out.reveal(words);
}
