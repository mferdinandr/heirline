import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { AddressInfo } from "node:net";
import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex } from "@noble/hashes/utils.js";
import { Keypair } from "@stellar/stellar-sdk";
import { afterAll, describe, expect, it } from "vitest";
import { buildCtxFromParts, parseArgs, run } from "@heirline/cli";
import { deriveKeypair, lintCopy, seedToWords } from "@heirline/core";
import { MockPoolAdapter } from "@heirline/pool-adapter";
import { createMockBackend, createWebServer } from "../src/index.js";

describe("heir page copy (unit)", () => {
  it("no banned claim in heir strings, limits and labels present", () => {
    const html = readFileSync("public/heir.html", "utf8") + readFileSync("public/heir.js", "utf8");
    expect(lintCopy(html)).toEqual([]);
    for (const must of ["unaudited", "recovery words", "DEMO", "not a legal will", "id=\"labels\"", "wallet or any XLM"]) expect(html, must).toContain(must);
  });
});

describe("mock backend follows the vault rules (unit)", () => {
  const closers: (() => void)[] = [];
  afterAll(() => closers.forEach((c) => c()));

  async function world() {
    const b = await createMockBackend();
    closers.push(b.close);
    const { server, token } = createWebServer({ mode: "mock", makeCtx: b.makeCtx, baseCtx: b.baseCtx, relayerUrl: b.relayerUrl, advanceClock: b.advance });
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
    closers.push(() => server.close());
    const port = (server.address() as AddressInfo).port;
    const call = async (method: string, path: string, body?: unknown) => {
      const r = await fetch(`http://127.0.0.1:${port}${path}`, { method, headers: { "x-heirline-token": token }, body: body ? JSON.stringify(body) : undefined });
      return { status: r.status, body: (await r.json()) as Record<string, unknown> };
    };
    const jobDone = async (path: string, body: unknown) => {
      const { body: j } = await call("POST", path, body);
      for (let i = 0; i < 200; i++) {
        const { body: s } = await call("GET", `/api/job/${j.jobId}`);
        if (s.done) return s as { lines: string[]; error?: string };
        await new Promise((r) => setTimeout(r, 50));
      }
      throw new Error("job timeout");
    };
    await call("POST", "/api/unlock", { passphrase: "long enough pass" });
    return { b, call, jobDone };
  }

  it("only the heir's own shards are listed, no amounts of others, and a full claim then spend works", async () => {
    const { b, call, jobDone } = await world();
    const ownerCmd = (...argv: string[]) => jobDone("/api/cmd", { argv });
    await ownerCmd("keys", "init");
    await ownerCmd("plan", "create", "--total", "4", "--heirs", "alice:50,bob:50", "--denominations", "1", "--demo", "--yes");
    const link = (await ownerCmd("invite", "--heir", "alice")).lines.find((l) => l.length > 100 && !l.includes(" "))!;
    const linkBob = (await ownerCmd("invite", "--heir", "bob")).lines.find((l) => l.length > 100 && !l.includes(" "))!;
    // bob accepts on another device: a separate home, same relayer inbox (the link carries the URL)
    const { mkdtempSync } = await import("node:fs");
    const { tmpdir } = await import("node:os");
    const bobHome = mkdtempSync(join(tmpdir(), "bob-"));
    const bp = parseArgs(["invite", "accept", linkBob, "--home", bobHome]);
    await run(buildCtxFromParts({ parsed: bp, env: { HEIRLINE_PASSPHRASE: "bob test passphrase" }, home: bobHome, submitter: b.submitter, reader: { readState: async () => { throw new Error("n/a"); }, listShards: async () => [] }, pool: () => new MockPoolAdapter(), rng: Math.random, sleep: async () => undefined, networkName: "testnet" }), bp);
    expect((await jobDone("/api/heir/accept", { link })).error).toBeUndefined();
    await ownerCmd("invite", "collect", "--yes");
    await ownerCmd("fund", "--yes");

    const found = await jobDone("/api/heir/find", {});
    expect(found.error).toBeUndefined();
    let st = (await call("GET", "/api/heir/status")).body as { shards: { address: string; phase: string; balance?: string }[]; labels: string[] };
    expect(st.shards.length).toBe(2); // 4 shards exist on the mock chain, alice sees her 2
    expect(JSON.stringify(st)).not.toMatch(/bob|total|percent|bps/i);
    expect(st.labels.join(" ")).toContain("MOCK");
    expect(st.shards.every((s) => s.balance === undefined)).toBe(true); // no balances until you control a shard

    // too early: contract-style rejection (NotYetClaimable #5)
    const early = await jobDone("/api/heir/claim", { action: "open", shard: st.shards[0].address });
    expect(early.lines.join("\n")).toContain("#5");
    b.advance(75);
    const open = await jobDone("/api/heir/claim", { action: "open", shard: st.shards[0].address });
    expect(open.lines.join("\n")).toContain("claim opened");
    const tooSoon = await jobDone("/api/heir/claim", { action: "finish", shard: st.shards[0].address });
    expect(tooSoon.lines.join("\n")).toContain("#7"); // grace not over
    b.advance(45);
    expect((await jobDone("/api/heir/claim", { action: "finish", shard: st.shards[0].address })).lines.join("\n")).toContain("moved to your key");

    st = (await call("GET", "/api/heir/status")).body as typeof st;
    const yours = st.shards.find((s) => s.phase === "yours")!;
    expect(yours.balance).toBe("10000000");
    const dest = Keypair.random().publicKey();
    const spend = await jobDone("/api/heir/spend", { shard: yours.address, to: dest, amountXlm: "0.5" });
    expect(spend.error).toBeUndefined();
    expect(b.balance(yours.address)).toBe(5_000_000n);
    expect(b.balance(dest)).toBe(5_000_000n);

    // the former owner can no longer act on that shard
    const ownerSeedCtx = b.makeCtx(parseArgs(["spend", "--shard", yours.address, "--token", b.nativeToken, "--to", dest, "--amount", "1"]), { HEIRLINE_PASSPHRASE: "long enough pass" }, { onLine: () => undefined });
    const op = parseArgs(["spend", "--shard", yours.address, "--token", b.nativeToken, "--to", dest, "--amount", "1"]);
    await expect(run(ownerSeedCtx, op)).rejects.toThrow(/#1/); // NotOwner
    void deriveKeypair; void sha256; void bytesToHex; void seedToWords;
  });

  it("backup check accepts the right words only and records it", async () => {
    const { b, call, jobDone } = await world();
    const ownerCmd = (...argv: string[]) => jobDone("/api/cmd", { argv });
    await ownerCmd("keys", "init");
    await ownerCmd("plan", "create", "--total", "1", "--heirs", "alice:100", "--denominations", "1", "--demo", "--yes");
    const link = (await ownerCmd("invite", "--heir", "alice")).lines.find((l) => l.length > 100 && !l.includes(" "))!;
    await jobDone("/api/heir/accept", { link });
    const words = ((await call("POST", "/api/heir/backup", {})).body.words as string).split(" ");
    expect(words.length).toBe(24);
    const { positions } = (await call("POST", "/api/heir/backup-challenge", {})).body as { positions: number[] };
    const wrong = Object.fromEntries(positions.map((p) => [String(p), "nope"]));
    expect((await call("POST", "/api/heir/backup-check", { answers: wrong })).body.ok).toBe(false);
    expect(((await call("GET", "/api/heir/status")).body as { backupVerified: boolean }).backupVerified).toBe(false);
    const right = Object.fromEntries(positions.map((p) => [String(p), words[p - 1]]));
    expect((await call("POST", "/api/heir/backup-check", { answers: right })).body.ok).toBe(true);
    expect(((await call("GET", "/api/heir/status")).body as { backupVerified: boolean }).backupVerified).toBe(true);
    void b;
  });
});
