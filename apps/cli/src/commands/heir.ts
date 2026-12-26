import { readFileSync } from "node:fs";
import { deriveHeirSalt, parsePackage, type HeirPackageV1 } from "@heirline/core";
import { bytesToHex } from "@noble/hashes/utils.js";
import { CliError, need, str, type Parsed } from "../args.js";
import { keypair, loadRoleSeed, type Ctx } from "../ctx.js";
import { signAndSend } from "./common.js";

function load(p: Parsed): HeirPackageV1 {
  return parsePackage(readFileSync(need(p.flags, "package"), "utf8"));
}
function pick(pkg: HeirPackageV1, p: Parsed) {
  const only = str(p.flags, "shard");
  const list = only ? pkg.shards.filter((s) => s.address === only || String(s.index) === only) : pkg.shards;
  if (list.length === 0) throw new CliError("no matching shard in the package");
  return list;
}

/** Heir `claim open`: needs only the package file and the heir key. A fee payer is whatever the submitter has (relayer or direct). */
export async function claimOpen(c: Ctx, p: Parsed) {
  const seed = loadRoleSeed(c, "heir");
  const results: { shard: string; tx?: string; error?: string }[] = [];
  for (const s of pick(load(p), p)) {
    try {
      const tx = await signAndSend(c, { method: "open_claim", vault: s.address, key: keypair(c, seed, "heir", s.index), params: () => ({ salt: bytesToHex(deriveHeirSalt(seed, s.index)) }) });
      results.push({ shard: s.address, tx });
      c.out.line(`claim opened on ${s.address}. tx ${tx} (via ${c.submitter.mode})`);
    } catch (e) {
      results.push({ shard: s.address, error: (e as Error).message });
      c.out.line(`${s.address}: ${(e as Error).message}`);
    }
  }
  c.out.result({ ok: results.every((r) => r.tx), via: c.submitter.mode, results });
}

export async function claimFinish(c: Ctx, p: Parsed) {
  const seed = loadRoleSeed(c, "heir");
  const results: { shard: string; tx?: string; error?: string }[] = [];
  for (const s of pick(load(p), p)) {
    try {
      const tx = await signAndSend(c, { method: "finish_claim", vault: s.address, key: keypair(c, seed, "heir", s.index), params: () => ({}) });
      results.push({ shard: s.address, tx });
      c.out.line(`control of ${s.address} moved to your key. tx ${tx} (via ${c.submitter.mode})`);
    } catch (e) {
      results.push({ shard: s.address, error: (e as Error).message });
      c.out.line(`${s.address}: ${(e as Error).message}`);
    }
  }
  c.out.result({ ok: results.every((r) => r.tx), via: c.submitter.mode, results });
}

/** `spend --as heir`: after takeover the heir key is the owner. It signs with the owner-action domain. */
export async function spendHeir(c: Ctx, p: Parsed) {
  const seed = loadRoleSeed(c, "heir");
  const [s] = pick(load(p), p);
  const tx = await signAndSend(c, { method: "spend", vault: s.address, key: keypair(c, seed, "heir", s.index), params: () => ({ token: need(p.flags, "token"), to: need(p.flags, "to"), amount: need(p.flags, "amount") }) });
  c.out.line(`spent from ${s.address}. tx ${tx} (via ${c.submitter.mode})`);
  c.out.result({ ok: true, tx, via: c.submitter.mode });
}
