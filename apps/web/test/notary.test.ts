import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { AddressInfo } from "node:net";
import { afterAll, describe, expect, it } from "vitest";
import { buildCtxFromParts, parseArgs, run } from "@heirline/cli";
import { lintCopy } from "@heirline/core";
import { MockPoolAdapter } from "@heirline/pool-adapter";
import { createMockBackend, createWebServer } from "../src/index.js";
import { uiSrc } from "./ui-src.js";

describe("notary page (unit)", () => {
  it("has no key, seed, passphrase or signing input, and no banned claim", () => {
    const html = uiSrc("pages/Notary.tsx", "Shell.tsx");
    const js = "";
    expect(html).not.toMatch(/PasswordInput|type="password"/i);
    expect(html + js).not.toMatch(/seed|private key|passphrase|recovery words|(^|[^a-z])sign\(/i);
    expect(html.match(/<(input|textarea|textinput|passwordinput)\b/gi)?.length).toBe(1); // only the pasted plan view
    expect(lintCopy(html + js)).toEqual([]);
    for (const must of ["unaudited", "DEMO", "not a legal will", 'id="labels"']) expect(html, must).toContain(must);
  });
});

describe("notary verify (unit)", () => {
  const closers: (() => void)[] = [];
  afterAll(() => closers.forEach((c) => c()));

  it("matches a good plan view, flags a changed commitment, and values with the median", async () => {
    const b = await createMockBackend();
    closers.push(b.close);
    const { server, token } = createWebServer({ mode: "mock", makeCtx: b.makeCtx, baseCtx: b.baseCtx, relayerUrl: b.relayerUrl, feeds: b.feeds });
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
    closers.push(() => server.close());
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    const call = async (method: string, path: string, body?: unknown) => {
      const r = await fetch(base + path, { method, headers: { "x-heirline-token": token }, body: body ? JSON.stringify(body) : undefined });
      return { status: r.status, body: (await r.json()) as Record<string, any> };
    };
    const job = async (argv: string[]) => (await jobLines(argv)).lines;
    const invite = async (h: string) => (await jobLines(["invite", "--heir", h])).lines.find((l) => l.length > 100 && !l.includes(" "))!;
    const jobLines = async (argv: string[]) => {
      const { body: j } = await call("POST", "/api/cmd", { argv });
      for (let i = 0; i < 200; i++) {
        const { body: s } = await call("GET", `/api/job/${j.jobId}`);
        if (s.done) { expect(s.error, argv.join(" ")).toBeUndefined(); return s as { lines: string[] }; }
        await new Promise((r) => setTimeout(r, 50));
      }
      throw new Error("timeout");
    };
    // notary routes need the token but never a passphrase
    expect((await fetch(base + "/api/notary/verify", { method: "POST", body: "{}" })).status).toBe(403);
    await call("POST", "/api/unlock", { passphrase: "long enough pass" });
    await job(["keys", "init"]);
    await job(["plan", "create", "--total", "4", "--heirs", "alice:50,bob:50", "--denominations", "1", "--demo", "--yes"]);
    for (const h of ["alice", "bob"]) {
      const link = await invite(h);
      const home = mkdtempSync(join(tmpdir(), `${h}-`));
      const bp = parseArgs(["invite", "accept", link, "--home", home]);
      await run(buildCtxFromParts({ parsed: bp, env: { HEIRLINE_PASSPHRASE: `${h} test passphrase` }, home, submitter: b.submitter, reader: { readState: async () => { throw new Error("n/a"); }, listShards: async () => [] }, pool: () => new MockPoolAdapter(), rng: Math.random, sleep: async () => undefined, networkName: "testnet" }), bp);
    }
    await job(["invite", "collect", "--yes"]);
    await job(["fund", "--yes"]);
    const out = join(mkdtempSync(join(tmpdir(), "notary-")), "view.json");
    await job(["package", "export", "--notary", "--out", out]);
    const text = readFileSync(out, "utf8");
    expect(text).not.toMatch(/alice|bob|percent|bps/i);

    const good = await call("POST", "/api/notary/verify", { text });
    expect(good.status).toBe(200);
    expect(good.body.allMatch).toBe(true);
    expect(good.body.valuation.price).toBeCloseTo(0.11);
    expect(good.body.valuation.excluded.map((e: { name: string; reason: string }) => `${e.name}:${e.reason}`)).toEqual(["MOCK-C:outlier"]);
    expect(good.body.labels.join(" ")).toContain("MOCK");

    const doc = JSON.parse(text);
    const first = doc.heirs[0].shards[0];
    first.commitmentHex = (first.commitmentHex[0] === "0" ? "1" : "0") + first.commitmentHex.slice(1);
    const bad = await call("POST", "/api/notary/verify", { text: JSON.stringify(doc) });
    expect(bad.body.allMatch).toBe(false);
    expect(bad.body.verification.filter((v: { ok: boolean }) => !v.ok).map((v: { reason: string }) => v.reason)).toEqual(["commitment-differs"]);
  });
});
