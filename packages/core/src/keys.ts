import { hkdf } from "@noble/hashes/hkdf.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { randomBytes } from "@noble/hashes/utils.js";
import { entropyToMnemonic, mnemonicToEntropy, validateMnemonic } from "@scure/bip39";
import { wordlist } from "@scure/bip39/wordlists/english.js";
import { mlDsa65 } from "./mldsa.js";

export type Role = "owner" | "heir" | "guardian";

const HKDF_SALT = new TextEncoder().encode("heirline/v1");

export function generateSeed(): Uint8Array {
  return randomBytes(32);
}

/** 32-byte seed -> 24 words (BIP39 wordlist, 8-bit checksum). */
export function seedToWords(seed: Uint8Array): string {
  if (seed.length !== 32) throw new Error("seed must be 32 bytes");
  return entropyToMnemonic(seed, wordlist);
}

export function wordsToSeed(words: string): Uint8Array {
  const normalized = words.trim().split(/\s+/).join(" ");
  if (normalized.split(" ").length !== 24) throw new Error("recovery phrase must be 24 words");
  if (!validateMnemonic(normalized, wordlist)) throw new Error("invalid recovery phrase (checksum or unknown word)");
  return mnemonicToEntropy(normalized, wordlist);
}

/** Per-role, per-shard ML-DSA-65 keypair, derived deterministically from the seed. */
export function deriveKeypair(seed: Uint8Array, role: Role, shardIndex: number) {
  if (!Number.isInteger(shardIndex) || shardIndex < 0) throw new Error("invalid shard index");
  const info = new TextEncoder().encode(`heirline/v1/${role}/${shardIndex}`);
  const keySeed = hkdf(sha256, seed, HKDF_SALT, info, 32);
  return mlDsa65.keygen(keySeed);
}
