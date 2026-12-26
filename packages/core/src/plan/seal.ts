import { hkdf } from "@noble/hashes/hkdf.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex, hexToBytes, randomBytes } from "@noble/hashes/utils.js";
import { ml_kem768 } from "@noble/post-quantum/ml-kem.js";
import { assertVersion, canonicalJson, PLAN_VERSION } from "./schema.js";

/** ML-KEM-768 keypair derived from a 32-byte seed, per purpose (e.g. "heir:<id>", "notary"). */
export function deriveKemKeypair(seed: Uint8Array, purpose: string) {
  const info = new TextEncoder().encode(`heirline/v1/kem/${purpose}`);
  return ml_kem768.keygen(hkdf(sha256, seed, new TextEncoder().encode("heirline/v1"), info, 64));
}

export interface SealedPackage {
  v: typeof PLAN_VERSION;
  kemCiphertext: string; // hex
  nonce: string; // hex
  ciphertext: string; // hex (AES-256-GCM, includes tag)
  aadHint: string; // hex sha256 of recipient label, bound as AAD
}

const aad = (recipient: string) => sha256(new TextEncoder().encode(`heirline/v1/plan|${recipient}`));

async function aesKey(shared: Uint8Array, usage: KeyUsage): Promise<CryptoKey> {
  const key = hkdf(sha256, shared, new TextEncoder().encode("heirline/v1"), new TextEncoder().encode("heirline/v1/plan-aes"), 32);
  return crypto.subtle.importKey("raw", key as BufferSource, "AES-GCM", false, [usage]);
}

/** Encrypt any versioned package to a recipient's ML-KEM-768 public key with AES-256-GCM. */
export async function sealPackage(pkg: { version: number }, recipientPublicKey: Uint8Array, recipientLabel: string): Promise<SealedPackage> {
  assertVersion(pkg);
  const { cipherText, sharedSecret } = ml_kem768.encapsulate(recipientPublicKey);
  const nonce = randomBytes(12);
  const data = new TextEncoder().encode(canonicalJson(pkg));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce as BufferSource, additionalData: aad(recipientLabel) as BufferSource }, await aesKey(sharedSecret, "encrypt"), data as BufferSource));
  return { v: PLAN_VERSION, kemCiphertext: bytesToHex(cipherText), nonce: bytesToHex(nonce), ciphertext: bytesToHex(ct), aadHint: bytesToHex(aad(recipientLabel)) };
}

/** Decrypt. Throws on a wrong key, wrong label, unknown version, or any tampering. */
export async function openPackage<T extends { version: number }>(sealed: SealedPackage, recipientSecretKey: Uint8Array, recipientLabel: string): Promise<T> {
  if (sealed.v !== PLAN_VERSION) throw new Error(`unsupported sealed package version: ${sealed.v}`);
  const shared = ml_kem768.decapsulate(hexToBytes(sealed.kemCiphertext), recipientSecretKey);
  const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: hexToBytes(sealed.nonce) as BufferSource, additionalData: aad(recipientLabel) as BufferSource }, await aesKey(shared, "decrypt"), hexToBytes(sealed.ciphertext) as BufferSource);
  const pkg = JSON.parse(new TextDecoder().decode(pt)) as T;
  assertVersion(pkg);
  return pkg;
}
