import { sha256 } from "@noble/hashes/sha2.js";
import { hexToBytes } from "@noble/hashes/utils.js";
import {
  actionDigest, actionSpec, type ActionParams, digestArgs, guardianCommit, heirCommit, verifyDigest,
} from "@heirline/core";

export const PUBLIC_KEY_HEX = 1952 * 2;
export const SIGNATURE_HEX = 3309 * 2;

export class PolicyError extends Error {
  constructor(public readonly code: string, message: string) {
    super(message);
  }
}

export interface VaultState {
  nonce: bigint;
  owner_hash: Uint8Array;
  heir_commit: Uint8Array;
  guardian_commit?: Uint8Array | null;
  last_seen: bigint;
  period?: bigint;
  grace?: bigint;
  claim_opened_at?: bigint | null;
  delay_used?: bigint;
}

export interface SubmitRequest {
  vault: string;
  method: string;
  params: ActionParams;
  /** Spread submission over this many seconds with random jitter (0 or absent = now). */
  windowSeconds?: number;
}

const fail = (code: string, msg: string): never => {
  throw new PolicyError(code, msg);
};
const str = (p: ActionParams, k: string): string => (typeof p[k] === "string" ? (p[k] as string) : fail("bad_request", `missing ${k}`));
const hex = (p: ActionParams, k: string, len: number): Uint8Array => {
  const s = str(p, k);
  if (s.length !== len || !/^[0-9a-f]+$/.test(s)) fail("bad_request", `${k} must be ${len / 2} bytes of lowercase hex`);
  return hexToBytes(s);
};
const eq = (a: Uint8Array, b: Uint8Array) => a.length === b.length && a.every((x, i) => x === b[i]);

/**
 * Pre-checks that mirror the contract so bad requests fail fast and cost nothing. The contract stays authoritative.
 * The relayer holds no user key, so it can only verify, never produce, a signature.
 */
export function precheck(req: SubmitRequest, state: VaultState, passphrase: string, nowSec: number): void {
  let spec;
  try {
    spec = actionSpec(req.method);
  } catch {
    return fail("unsupported_action", `unsupported action ${req.method}`);
  }
  const p = req.params ?? {};
  if (spec.role === "none") return;
  const digestFor = () => {
    try {
      return actionDigest({ domain: spec.domain, networkPassphrase: passphrase, vault: req.vault, nonce: state.nonce, action: req.method, args: digestArgs(req.method, p) });
    } catch (e) {
      return fail("bad_request", (e as Error).message);
    }
  };
  if (spec.role === "guardian") {
    const pks = (p.guardian_pks as string[] | undefined) ?? fail("bad_request", "missing guardian_pks");
    const sigs = (p.sigs as string[] | undefined) ?? fail("bad_request", "missing sigs");
    const idx = ((p.signer_idx as string[] | undefined) ?? fail("bad_request", "missing signer_idx")).map(Number);
    const threshold = Number(str(p, "threshold"));
    if (!Array.isArray(pks) || !Array.isArray(sigs) || idx.length !== sigs.length) fail("bad_request", "guardian arrays do not line up");
    if (new Set(idx).size !== idx.length || idx.some((i) => !Number.isInteger(i) || i < 0 || i >= pks.length)) fail("bad_request", "bad signer_idx");
    if (idx.length < threshold) fail("below_threshold", "not enough guardian signatures");
    const keys = pks.map((k) => hexToBytes(k));
    if (!state.guardian_commit || !eq(guardianCommit(keys, threshold, hex(p, "salt", 64)), state.guardian_commit)) fail("not_guardian", "guardian set does not match the commitment");
    const d = digestFor();
    idx.forEach((i, n) => {
      if (!verifyDigest(hexToBytes(sigs[n]), d, keys[i])) fail("bad_signature", `guardian signature ${n} is invalid`);
    });
    return;
  }
  const pk = hex(p, "pk", PUBLIC_KEY_HEX);
  const sig = hex(p, "sig", SIGNATURE_HEX);
  if (spec.role === "owner" && !eq(sha256(pk), state.owner_hash)) fail("not_owner", "public key does not match the vault owner");
  if (req.method === "open_claim" && !eq(heirCommit(pk, hex(p, "salt", 64)), state.heir_commit)) fail("not_heir", "public key does not match the heir commitment");
  if (!verifyDigest(sig, digestFor(), pk)) fail("bad_signature", "signature does not verify for this vault, nonce and arguments");
  if (req.method === "check_in") {
    const at = BigInt(str(p, "signed_at"));
    if (at <= state.last_seen || at > BigInt(nowSec)) fail("invalid_time", "signed_at must be after last_seen and not in the future");
  }
}

/** Simple sliding-window rate limit per key. */
export class RateLimiter {
  private hits = new Map<string, number[]>();
  constructor(private readonly max: number, private readonly windowMs: number) {}
  allow(key: string, nowMs: number): boolean {
    const recent = (this.hits.get(key) ?? []).filter((t) => nowMs - t < this.windowMs);
    if (recent.length >= this.max) {
      this.hits.set(key, recent);
      return false;
    }
    recent.push(nowMs);
    this.hits.set(key, recent);
    return true;
  }
}
