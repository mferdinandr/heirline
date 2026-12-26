// Dev helper: sign a vault action with the owner key of shard 0.
// Usage: tsx scripts/sign.ts <action> <vault> <nonce> [arg ...]
//   check_in <signed_at>
//   spend <token> <to> <amount>
// Seed: HEIRLINE_SEED_HEX (default: the public golden-vector seed; TESTNET DEMO ONLY).
import { hexToBytes, bytesToHex } from "@noble/hashes/utils.js";
import { Address, nativeToScVal } from "@stellar/stellar-sdk";
import { actionDigest, deriveKeypair, signDigest } from "../src/index.js";

const [action, vault, nonce, ...rest] = process.argv.slice(2);
const seedHex = process.env.HEIRLINE_SEED_HEX ?? "0102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f20";
const passphrase = process.env.NETWORK_PASSPHRASE ?? "Test SDF Network ; September 2015";
const args =
  action === "check_in" ? [nativeToScVal(BigInt(rest[0]), { type: "u64" })]
  : action === "spend" ? [new Address(rest[0]).toScVal(), new Address(rest[1]).toScVal(), nativeToScVal(BigInt(rest[2]), { type: "i128" })]
  : (() => { throw new Error("unsupported action " + action); })();
const owner = deriveKeypair(hexToBytes(seedHex), "owner", 0);
const digest = actionDigest({ networkPassphrase: passphrase, vault, nonce: BigInt(nonce), action, args });
console.log(JSON.stringify({ pk: bytesToHex(owner.publicKey), sig: bytesToHex(signDigest(digest, owner.secretKey)) }));
