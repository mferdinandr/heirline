import { sha256 } from "@noble/hashes/sha2.js";
import { describe, expect, it } from "vitest";
import { deriveHeirSalt, deriveKeypair, heirCommit, matchHeirShards, matchOwnerShards, type ShardView } from "../src/index.js";

const OWNER = new Uint8Array(32).fill(1);
const A = new Uint8Array(32).fill(2);
const B = new Uint8Array(32).fill(3);
const other = new Uint8Array(32).fill(250);

const view = (address: string, ownerIdx: number, heirSeed: Uint8Array, heirIdx: number): ShardView => ({
  address,
  owner_hash: sha256(deriveKeypair(OWNER, "owner", ownerIdx).publicKey),
  heir_commit: heirCommit(deriveKeypair(heirSeed, "heir", heirIdx).publicKey, deriveHeirSalt(heirSeed, heirIdx)),
});

describe("scan matching (unit)", () => {
  const views = [view("C1", 0, A, 0), view("C2", 1, A, 1), view("C3", 2, B, 0), { address: "C4", owner_hash: sha256(new Uint8Array(3)), heir_commit: sha256(new Uint8Array(4)) }];
  it("owner recovers only shards controlled by their keys", () => {
    expect(matchOwnerShards(views, OWNER).map((m) => [m.address, m.ownerIndex])).toEqual([["C1", 0], ["C2", 1], ["C3", 2]]);
    expect(matchOwnerShards(views, other)).toEqual([]);
  });
  it("heir finds own shards and never another heir's", () => {
    expect(matchHeirShards(views, A).map((m) => [m.address, m.heirIndex])).toEqual([["C1", 0], ["C2", 1]]);
    expect(matchHeirShards(views, B).map((m) => m.address)).toEqual(["C3"]);
    expect(matchHeirShards(views, other)).toEqual([]);
  });
  it("recognises a shard already taken over by the heir key", () => {
    const taken: ShardView = { address: "C9", owner_hash: sha256(deriveKeypair(A, "heir", 5).publicKey), heir_commit: new Uint8Array(32) };
    expect(matchHeirShards([taken], A)).toEqual([{ address: "C9", heirIndex: 5, takenOver: true }]);
  });
});
