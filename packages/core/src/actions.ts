import { Address, nativeToScVal, xdr } from "@stellar/stellar-sdk";
import { bytesToHex, hexToBytes } from "@noble/hashes/utils.js";
import { actionDigest, GUARDIAN_ACTION_DOMAIN, HEIR_ACTION_DOMAIN, OWNER_ACTION_DOMAIN, signDigest } from "./digest.js";

/** Wire format shared by the relayer, the CLI and the web app: strings for bytes (hex), ints (decimal) and addresses. */
export type ActionParams = Record<string, string | string[]>;

export type ActionRole = "owner" | "heir" | "guardian" | "none";

export interface ActionSpec {
  role: ActionRole;
  /** Digest domain; none for `refresh`, which needs no signature. */
  domain?: string;
  /** Contract argument names in call order. */
  call: string[];
  /** Names of the params that enter the signed digest, in order. */
  signed: string[];
}

/** Every vault action that can be relayed. Argument order must match the contract. */
export const ACTIONS: Record<string, ActionSpec> = {
  check_in: { role: "owner", domain: OWNER_ACTION_DOMAIN, call: ["pk", "sig", "signed_at"], signed: ["signed_at"] },
  spend: { role: "owner", domain: OWNER_ACTION_DOMAIN, call: ["pk", "sig", "token", "to", "amount"], signed: ["token", "to", "amount"] },
  set_heir: { role: "owner", domain: OWNER_ACTION_DOMAIN, call: ["pk", "sig", "heir_commit"], signed: ["heir_commit"] },
  set_guardians: { role: "owner", domain: OWNER_ACTION_DOMAIN, call: ["pk", "sig", "guardian_commit"], signed: ["guardian_commit"] },
  open_claim: { role: "heir", domain: HEIR_ACTION_DOMAIN, call: ["pk", "salt", "sig"], signed: [] },
  finish_claim: { role: "heir", domain: HEIR_ACTION_DOMAIN, call: ["pk", "sig"], signed: [] },
  delay_claim: {
    role: "guardian",
    domain: GUARDIAN_ACTION_DOMAIN,
    call: ["guardian_pks", "threshold", "salt", "signer_idx", "sigs", "delay"],
    signed: ["delay"],
  },
  refresh: { role: "none", call: [], signed: [] },
};

const one = (v: string | string[] | undefined, name: string): string => {
  if (typeof v !== "string") throw new Error(`param ${name} must be a string`);
  return v;
};
const many = (v: string | string[] | undefined, name: string): string[] => {
  if (!Array.isArray(v) || v.some((x) => typeof x !== "string")) throw new Error(`param ${name} must be a string array`);
  return v;
};
const bytes = (v: string) => {
  if (!/^([0-9a-f]{2})*$/.test(v)) throw new Error("bytes must be lowercase hex");
  return nativeToScVal(Buffer.from(hexToBytes(v)), { type: "bytes" });
};
const uint = (v: string, type: "u64" | "u32") => {
  if (!/^\d+$/.test(v)) throw new Error("integer must be decimal digits");
  return nativeToScVal(type === "u32" ? Number(v) : BigInt(v), { type });
};

/** Convert one named param to its ScVal. Used for both the contract call and the signed digest. */
export function paramToScVal(name: string, p: ActionParams): xdr.ScVal {
  switch (name) {
    case "pk": case "sig": case "salt": case "guardian_commit": case "heir_commit":
      return bytes(one(p[name], name));
    case "signed_at": case "delay":
      return uint(one(p[name], name), "u64");
    case "threshold":
      return uint(one(p[name], name), "u32");
    case "token": case "to":
      return new Address(one(p[name], name)).toScVal();
    case "amount": {
      const a = one(p[name], name);
      if (!/^\d+$/.test(a)) throw new Error("amount must be decimal digits");
      return nativeToScVal(BigInt(a), { type: "i128" });
    }
    case "guardian_pks": case "sigs":
      return xdr.ScVal.scvVec(many(p[name], name).map(bytes));
    case "signer_idx":
      return xdr.ScVal.scvVec(many(p[name], name).map((x) => uint(x, "u32")));
    default:
      throw new Error(`unknown param ${name}`);
  }
}

export function actionSpec(method: string): ActionSpec {
  const s = Object.prototype.hasOwnProperty.call(ACTIONS, method) ? ACTIONS[method] : undefined;
  if (!s) throw new Error(`unsupported action ${method}`);
  return s;
}

/** Contract call arguments in order. */
export function callArgs(method: string, p: ActionParams): xdr.ScVal[] {
  return actionSpec(method).call.map((n) => paramToScVal(n, p));
}

/** The ScVal arguments that go into the signed digest. */
export function digestArgs(method: string, p: ActionParams): xdr.ScVal[] {
  return actionSpec(method).signed.map((n) => paramToScVal(n, p));
}

/**
 * Sign a single-signer action (owner or heir) and return the full params to send: the given params plus `pk` and `sig`.
 * `domain` defaults to the action's own domain. The secret key never leaves this call.
 */
export function signAction(o: {
  method: string;
  vault: string;
  nonce: bigint;
  passphrase: string;
  params: ActionParams;
  key: { publicKey: Uint8Array; secretKey: Uint8Array };
}): ActionParams {
  const spec = actionSpec(o.method);
  if (spec.role !== "owner" && spec.role !== "heir") throw new Error(`${o.method} is not a single-signer action`);
  const d = actionDigest({ domain: spec.domain, networkPassphrase: o.passphrase, vault: o.vault, nonce: o.nonce, action: o.method, args: digestArgs(o.method, o.params) });
  return { ...o.params, pk: bytesToHex(o.key.publicKey), sig: bytesToHex(signDigest(d, o.key.secretKey)) };
}
