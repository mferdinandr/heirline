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
