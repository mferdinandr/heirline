import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { AddressInfo } from "node:net";
import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex } from "@noble/hashes/utils.js";
import { Keypair } from "@stellar/stellar-sdk";
import { describe, expect, it } from "vitest";
import { deriveKeypair, deriveHeirSalt, heirCommit, seedToWords } from "@heirline/core";
import { Chain, createRelayer } from "@heirline/relayer";
import { loadSeed } from "../src/index.js";
import { exec, harness, NOW, tmpHome } from "./helpers.js";

describe("invite -> accept -> collect (unit, in-process relayer)", () => {
  it("creates shards from heir commitments only, one distinct owner key per shard", async () => {
    const chain = { passphrase: "x", payerAddress: Keypair.random().publicKey() } as unknown as Chain;
    const { server } = createRelayer({ chain, network: "testnet", now: () => NOW * 1000 });
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
    const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

    const owner = harness({ relayerUrl: url });
    await exec(owner, "keys", "init");
    await exec(owner, "plan", "create", "--total", "30", "--heirs", "alice:100", "--denominations", "10", "--yes");
    await exec(owner, "invite", "--heir", "alice");
    const link = owner.lines.find((l) => l.length > 100 && !l.includes(" "))!;

    const heir = harness({ home: tmpHome(), relayerUrl: url, flags: ["--verbose"] });
    await exec(heir, "invite", "accept", link, "--verbose");
    const heirSeed = loadSeed(join(heir.ctx.home, "heir.key"), "correct horse battery");
    expect(heir.lines.join("\n")).not.toContain(seedToWords(heirSeed)); // accept never prints the words
    await expect(exec(heir, "invite", "accept", link)).rejects.toThrow(/already exists/); // key file is never overwritten

    await exec(owner, "invite", "collect");
    expect(owner.created.length).toBe(0); // no --yes: nothing created
    await exec(owner, "invite", "collect", "--yes");
    expect(owner.created.length).toBe(3);

    const ownerSeed = loadSeed(join(owner.ctx.home, "owner.key"), "correct horse battery");
    const plan = JSON.parse(readFileSync(join(owner.ctx.home, "plan.json"), "utf8"));
    const shards = plan.heirs[0].shards as { ownerIndex: number; heirIndex: number; commitmentHex: string; address: string }[];
    expect(shards.every((s) => s.address)).toBe(true);
    for (const s of shards) {
      expect(s.commitmentHex).toBe(bytesToHex(heirCommit(deriveKeypair(heirSeed, "heir", s.heirIndex).publicKey, deriveHeirSalt(heirSeed, s.heirIndex))));
      const made = owner.created.find((c) => c.heirCommit === s.commitmentHex)!;
      expect(made.ownerHash).toBe(bytesToHex(sha256(deriveKeypair(ownerSeed, "owner", s.ownerIndex).publicKey)));
    }
    expect(new Set(owner.created.map((c) => c.ownerHash)).size).toBe(3);
    server.close();
  });
  it("invites need a relayer", async () => {
    const h = harness();
    await exec(h, "keys", "init");
    await exec(h, "plan", "create", "--total", "10", "--heirs", "alice:100", "--denominations", "10", "--yes");
    await expect(exec(h, "invite", "--heir", "alice")).rejects.toThrow(/relayer/);
  });
});
