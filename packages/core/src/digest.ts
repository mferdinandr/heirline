import { sha256 } from "@noble/hashes/sha2.js";
import { Address, nativeToScVal, xdr } from "@stellar/stellar-sdk";
import { mlDsa65 } from "./mldsa.js";

/** Signing context passed to ML-DSA (FIPS 204 context string, at most 255 bytes). */
export const SIGNING_CONTEXT = new TextEncoder().encode("heirline/v1");
export const OWNER_ACTION_DOMAIN = "heirline/v1/owner-action";
export const HEIR_ACTION_DOMAIN = "heirline/v1/heir-action";
export const GUARDIAN_ACTION_DOMAIN = "heirline/v1/guardian-action";

export function networkId(passphrase: string): Uint8Array {
  return sha256(new TextEncoder().encode(passphrase));
}

export interface ActionInput {
  domain?: string;
  networkPassphrase: string;
  vault: string; // C... contract address
  nonce: bigint;
  action: string; // e.g. "check_in"
  args?: xdr.ScVal[];
}

/**
 * digest = SHA-256(XDR(Vec[Bytes(domain), BytesN32(network_id), Address(vault), U64(nonce), Symbol(action), Vec(args)]))
 * The contract rebuilds the same ScVal vector and hashes `env.to_xdr(...)`.
 */
export function actionDigest(i: ActionInput): Uint8Array {
  const v = xdr.ScVal.scvVec([
    nativeToScVal(Buffer.from(i.domain ?? OWNER_ACTION_DOMAIN), { type: "bytes" }),
    nativeToScVal(Buffer.from(networkId(i.networkPassphrase)), { type: "bytes" }),
    new Address(i.vault).toScVal(),
    nativeToScVal(i.nonce, { type: "u64" }),
    xdr.ScVal.scvSymbol(i.action),
    xdr.ScVal.scvVec(i.args ?? []),
  ]);
  return sha256(v.toXDR());
}

export function signDigest(digest: Uint8Array, secretKey: Uint8Array, context = SIGNING_CONTEXT): Uint8Array {
  return mlDsa65.sign(digest, secretKey, context);
}

export function verifyDigest(sig: Uint8Array, digest: Uint8Array, publicKey: Uint8Array, context = SIGNING_CONTEXT): boolean {
  return mlDsa65.verify(sig, digest, publicKey, context);
}
