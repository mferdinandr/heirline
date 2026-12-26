import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { CliError } from "./args.js";

interface Stored {
  v: 1;
  kdf: "scrypt";
  salt: string;
  nonce: string;
  tag: string;
  ct: string;
}

const key = (pass: string, salt: Buffer) => scryptSync(pass, salt, 32, { N: 1 << 15, r: 8, p: 1, maxmem: 128 * 1024 * 1024 });

/** Seed encrypted at rest with a passphrase (scrypt + AES-256-GCM). The file never holds the seed in the clear. */
export function saveSeed(path: string, seed: Uint8Array, passphrase: string, overwrite = false): void {
  if (existsSync(path) && !overwrite) throw new CliError(`${path} already exists; refusing to overwrite a key file`);
  if (passphrase.length < 8) throw new CliError("passphrase must be at least 8 characters");
  const salt = randomBytes(16);
  const nonce = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(passphrase, salt), nonce);
  const ct = Buffer.concat([c.update(seed), c.final()]);
  const stored: Stored = { v: 1, kdf: "scrypt", salt: salt.toString("hex"), nonce: nonce.toString("hex"), tag: c.getAuthTag().toString("hex"), ct: ct.toString("hex") };
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify(stored), { mode: 0o600 });
}

export function loadSeed(path: string, passphrase: string): Uint8Array {
  if (!existsSync(path)) throw new CliError(`no key file at ${path}; run \`keys init\` first`);
  const s = JSON.parse(readFileSync(path, "utf8")) as Stored;
  try {
    const d = createDecipheriv("aes-256-gcm", key(passphrase, Buffer.from(s.salt, "hex")), Buffer.from(s.nonce, "hex"));
    d.setAuthTag(Buffer.from(s.tag, "hex"));
    return new Uint8Array(Buffer.concat([d.update(Buffer.from(s.ct, "hex")), d.final()]));
  } catch {
    throw new CliError("wrong passphrase or damaged key file");
  }
}
