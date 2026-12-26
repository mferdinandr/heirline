import { hkdf } from "@noble/hashes/hkdf.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex, hexToBytes, randomBytes } from "@noble/hashes/utils.js";
import { heirCommit } from "../commit.js";
import { deriveKeypair, generateSeed, seedToWords } from "../keys.js";
import { deriveKemKeypair, openPackage, sealPackage, type SealedPackage } from "../plan/seal.js";

export const INVITE_VERSION = 1;
export const MAX_INVITE_SHARDS = 32;

export class InviteExpired extends Error {
  constructor() {
    super("InviteExpired: this invite link has expired, ask the owner for a new one");
  }
}
export class InviteUsed extends Error {
  constructor() {
    super("InviteUsed: this invite link was already used");
  }
}
export class InviteInvalid extends Error {}

/** What the link carries. No heir identity, no percentage, nothing secret: the owner's KEM public key is public by design. */
export interface InviteToken {
  v: typeof INVITE_VERSION;
  id: string; // random 128-bit hex
  exp: number; // unix seconds
  shards: number; // how many shards this heir will control
  /** First key index to use. 0 for a new heir; higher when an existing heir (same seed) receives more shards. */
  startIndex?: number;
  ownerKemPk: string; // hex ML-KEM-768 public key, derived per invite
}

/** Contents of the encrypted response. Only commitments. */
export interface InviteResponse {
  version: 1;
  inviteId: string;
  commitments: { index: number; heirCommit: string }[];
}

export function createInvite(ownerSeed: Uint8Array, o: { shards: number; ttlSeconds: number; now: number; id?: string; startIndex?: number }): InviteToken {
  if (!Number.isInteger(o.shards) || o.shards < 1 || o.shards > MAX_INVITE_SHARDS) throw new InviteInvalid("shards must be 1..32");
  if (!(o.ttlSeconds > 0)) throw new InviteInvalid("ttl must be positive");
  const id = o.id ?? bytesToHex(randomBytes(16));
  return { v: INVITE_VERSION, id, exp: o.now + o.ttlSeconds, shards: o.shards, ...(o.startIndex ? { startIndex: o.startIndex } : {}), ownerKemPk: bytesToHex(deriveKemKeypair(ownerSeed, `invite:${id}`).publicKey) };
}

export const inviteToLink = (t: InviteToken): string => Buffer.from(JSON.stringify(t)).toString("base64url");

export function parseInvite(link: string): InviteToken {
  try {
    const t = JSON.parse(Buffer.from(link, "base64url").toString("utf8")) as InviteToken;
    if (t.v !== INVITE_VERSION || !/^[0-9a-f]{32}$/.test(t.id) || !Number.isInteger(t.exp) || !Number.isInteger(t.shards) || typeof t.ownerKemPk !== "string") throw new Error();
    return t;
  } catch {
    throw new InviteInvalid("not a valid Heirline invite");
  }
}

/** Per-shard commitment salt, derived from the heir seed so the 24 words recover it. Never sent to anyone. */
export function deriveHeirSalt(seed: Uint8Array, shardIndex: number): Uint8Array {
  return hkdf(sha256, seed, new TextEncoder().encode("heirline/v1"), new TextEncoder().encode(`heirline/v1/heir-salt/${shardIndex}`), 32);
}

/**
 * Runs on the heir's device. Creates a fresh seed, derives one ML-DSA key per shard and returns:
 * - `response`: only commitments, sealed to the owner (send this to the relayer)
 * - `words`: the heir's 24-word recovery phrase (show once; it never leaves the device)
 */
export async function acceptInvite(token: InviteToken, o: { now: number; seed?: Uint8Array }): Promise<{ response: SealedPackage; words: string; seed: Uint8Array }> {
  if (o.now >= token.exp) throw new InviteExpired();
  const seed = o.seed ?? generateSeed();
  const start = token.startIndex ?? 0;
  const commitments = Array.from({ length: token.shards }, (_, k) => ({
    index: start + k,
    heirCommit: bytesToHex(heirCommit(deriveKeypair(seed, "heir", start + k).publicKey, deriveHeirSalt(seed, start + k))),
  }));
  const body: InviteResponse = { version: 1, inviteId: token.id, commitments };
  const response = await sealPackage(body, hexToBytes(token.ownerKemPk), `invite:${token.id}`);
  return { response, words: seedToWords(seed), seed };
}

/** Owner side: decrypt the heir's response. Throws on a wrong key or tampering. */
export async function openInviteResponse(sealed: SealedPackage, ownerSeed: Uint8Array, inviteId: string): Promise<InviteResponse> {
  const r = await openPackage<InviteResponse>(sealed, deriveKemKeypair(ownerSeed, `invite:${inviteId}`).secretKey, `invite:${inviteId}`);
  if (r.inviteId !== inviteId) throw new InviteInvalid("response belongs to another invite");
  return r;
}
