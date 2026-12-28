import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { request as httpRequest } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, describe, expect, it } from "vitest";
import { lintCopy } from "@heirline/core";
import { createMockBackend, createWebServer } from "../src/index.js";

describe("copy lint (unit)", () => {
  it("no banned claim appears in any UI string", () => {
    const files = [...readdirSync("public").filter((f) => f !== "wallet-bundle.js" /* generated third-party bundle */).map((f) => join("public", f)), "src/server.ts", "src/mock.ts", "src/main.ts"];
    for (const f of files) expect(lintCopy(readFileSync(f, "utf8")), f).toEqual([]);
  });
  it("the page shows the limitations and mode labels", () => {
    const html = readFileSync("public/index.html", "utf8");
    for (const must of ["unaudited", "testnet-only", "not post-quantum", "DEMO", "not a legal will", "id=\"labels\""]) expect(html, must).toContain(must);
  });
});

describe("local companion api (unit, mock backend)", () => {
  let close: () => void = () => undefined;
  afterAll(() => close());
  async function start() {
    const b = await createMockBackend();
    const { server, token } = createWebServer({ mode: "mock", makeCtx: b.makeCtx, baseCtx: b.baseCtx, relayerUrl: b.relayerUrl });
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
    close = () => (server.close(), b.close());
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    const call = (method: string, path: string, body?: unknown, tok: string | null = token) =>
      fetch(base + path, { method, headers: { ...(tok ? { "x-heirline-token": tok } : {}), host: `127.0.0.1:${(server.address() as AddressInfo).port}` }, body: body ? JSON.stringify(body) : undefined });
    return { call, b, base };
  }

  it("refuses requests without the token and commands outside the allow list", async () => {
    const { call } = await start();
    expect((await call("GET", "/api/status", undefined, null)).status).toBe(403);
    expect((await call("POST", "/api/unlock", { passphrase: "long enough pass" }, "wrong")).status).toBe(403);
    expect((await call("POST", "/api/unlock", { passphrase: "long enough pass" })).status).toBe(200);
    for (const argv of [["keys", "backup"], ["spend", "--shard", "x"], ["claim", "open"], ["pool", "withdraw"]]) {
      expect((await call("POST", "/api/cmd", { argv })).status, argv.join(" ")).toBe(403);
    }
  });
  it("serves the page with the token and refuses a foreign Host header", async () => {
    const { base } = await start();
    const html = await (await fetch(base + "/app")).text();
    expect(html).toMatch(/data-token="[0-9a-f]{32}"/);
    const status = await new Promise<number>((resolve, reject) => {
      const u = new URL(base);
      const req = httpRequest({ host: u.hostname, port: u.port, path: "/", headers: { host: "evil.example" } }, (res) => (res.resume(), resolve(res.statusCode ?? 0)));
      req.on("error", reject);
      req.end();
    });
    expect(status).toBe(403);
  });
  it("the plan preview sends no transaction", async () => {
    const { call, b } = await start();
    await call("POST", "/api/unlock", { passphrase: "long enough pass" });
    await (await call("POST", "/api/cmd", { argv: ["keys", "init"] })).json();
    await new Promise((r) => setTimeout(r, 1500));
    const { jobId } = (await (await call("POST", "/api/cmd", { argv: ["plan", "create", "--total", "100", "--heirs", "alice:60,bob:40", "--denominations", "10"] })).json()) as { jobId: string };
    let job: { done: boolean; lines: string[]; error?: string } = { done: false, lines: [] };
    for (let i = 0; i < 50 && !job.done; i++) {
      await new Promise((r) => setTimeout(r, 100));
      job = (await (await call("GET", `/api/job/${jobId}`)).json()) as typeof job;
    }
    expect(job.error).toBeUndefined();
    expect(job.lines.join("\n")).toContain("Not confirmed");
    expect(b.stats().txs).toBe(0);
  });
});

describe("wallet connect (unit)", () => {
  it("is honest when Privy is not configured and never ships a secret", async () => {
    const { readFileSync } = await import("node:fs");
    const js = readFileSync("public/wallet.js", "utf8");
    const html = readFileSync("public/index.html", "utf8");
    expect(js).toContain("Not configured (belum selesai)");
    expect(js).not.toMatch(/app[_-]?secret/i);
    expect(html).toContain("not done yet");
    expect(lintCopy(js + html)).toEqual([]);
  });
});

describe("landing page (unit)", () => {
  it("is honest, accessible and free of banned claims", async () => {
    const { readFileSync } = await import("node:fs");
    const html = readFileSync("public/landing.html", "utf8") + readFileSync("public/landing.js", "utf8");
    for (const must of ["unaudited", "not a legal will", "Not done yet", "Works on Stellar testnet", "MOCK", "prefers-reduced-motion"].slice(0, 5)) expect(html, must).toContain(must);
    expect(readFileSync("public/landing.css", "utf8")).toContain("prefers-reduced-motion");
    expect(html).toContain('type="range"');
    expect(lintCopy(html)).toEqual([]);
  });
});
