import { sha256 } from "@noble/hashes/sha2.js";
import { concatBytes } from "@noble/hashes/utils.js";

export const HEIR_COMMIT_DOMAIN = "heirline/v1/heir-commit";

/** owner_hash = SHA-256(owner ML-DSA public key) */
export function ownerHash(ownerPublicKey: Uint8Array): Uint8Array {
  return sha256(ownerPublicKey);
}

/** heir_commit = SHA-256(domain || heir public key || salt) */
export function heirCommit(heirPublicKey: Uint8Array, salt: Uint8Array): Uint8Array {
  return sha256(concatBytes(new TextEncoder().encode(HEIR_COMMIT_DOMAIN), heirPublicKey, salt));
}

export const GUARDIAN_COMMIT_DOMAIN = "heirline/v1/guardian-commit";

/** guardian_commit = SHA-256(domain || pk_0 || ... || pk_n || threshold (u32 big-endian) || salt), keys in the committed order */
export function guardianCommit(publicKeys: Uint8Array[], threshold: number, salt: Uint8Array): Uint8Array {
  const t = new Uint8Array(4);
  new DataView(t.buffer).setUint32(0, threshold, false);
  return sha256(concatBytes(new TextEncoder().encode(GUARDIAN_COMMIT_DOMAIN), ...publicKeys, t, salt));
}
