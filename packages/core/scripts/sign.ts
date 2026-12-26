// Dev helper: sign a vault action with the owner key of shard 0.
// Usage: tsx scripts/sign.ts <action> <vault> <nonce> [arg ...]
//   check_in <signed_at>
//   spend <token> <to> <amount>
//   open_claim | finish_claim   (signed by the heir key of shard 0, heir-action domain)
// Seed: HEIRLINE_SEED_HEX (default: the public golden-vector seed; TESTNET DEMO ONLY).
import { hexToBytes, bytesToHex } from "@noble/hashes/utils.js";
import { Address, nativeToScVal } from "@stellar/stellar-sdk";
import { actionDigest, deriveKeypair, HEIR_ACTION_DOMAIN, signDigest } from "../src/index.js";

const [action, vault, nonce, ...rest] = process.argv.slice(2);
const seedHex = process.env.HEIRLINE_SEED_HEX ?? "0102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f20";
const passphrase = process.env.NETWORK_PASSPHRASE ?? "Test SDF Network ; September 2015";
const args =
  action === "check_in" ? [nativeToScVal(BigInt(rest[0]), { type: "u64" })]
  : action === "spend" ? [new Address(rest[0]).toScVal(), new Address(rest[1]).toScVal(), nativeToScVal(BigInt(rest[2]), { type: "i128" })]
  : action === "open_claim" || action === "finish_claim" ? []
  : (() => { throw new Error("unsupported action " + action); })();
const heirAction = action === "open_claim" || action === "finish_claim";
const k = deriveKeypair(hexToBytes(seedHex), heirAction ? "heir" : "owner", 0);
const digest = actionDigest({ domain: heirAction ? HEIR_ACTION_DOMAIN : undefined, networkPassphrase: passphrase, vault, nonce: BigInt(nonce), action, args });
console.log(JSON.stringify({ pk: bytesToHex(k.publicKey), sig: bytesToHex(signDigest(digest, k.secretKey)) }));
