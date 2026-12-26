import { ml_dsa65 } from "@noble/post-quantum/ml-dsa.js";

/** Narrow ML-DSA-65 interface so the library can be swapped without touching callers. */
export interface MlDsa65 {
  keygen(seed: Uint8Array): { publicKey: Uint8Array; secretKey: Uint8Array };
  sign(msg: Uint8Array, secretKey: Uint8Array, context: Uint8Array): Uint8Array;
  verify(sig: Uint8Array, msg: Uint8Array, publicKey: Uint8Array, context: Uint8Array): boolean;
}

export const PUBLIC_KEY_BYTES = 1952;
export const SIGNATURE_BYTES = 3309;

/** Pure ML-DSA (FIPS 204 external interface), the variant the CAP-87 host function verifies. */
export const mlDsa65: MlDsa65 = {
  keygen: (seed) => ml_dsa65.keygen(seed),
  sign: (msg, secretKey, context) => ml_dsa65.sign(msg, secretKey, { context }),
  verify: (sig, msg, publicKey, context) => ml_dsa65.verify(sig, msg, publicKey, { context }),
};
