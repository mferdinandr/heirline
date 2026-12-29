import { randomBytes, randomInt } from "node:crypto";
import { createServer, type IncomingMessage, type Server } from "node:http";
import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, dirname, extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex } from "@noble/hashes/utils.js";
import { CliError, keyPath, loadPlan, loadSeed, parseArgs, planPath, run, type Ctx } from "@heirline/cli";
import { deriveKeypair, parsePackage, seedToWords, valueWithFeeds, verifyShards, type PriceFeed, type ShardEntry } from "@heirline/core";
import { parseAmount } from "@heirline/pool-adapter";

// The React app (apps/ui) builds into dist. `make ui-build` creates it.
const PUBLIC = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "ui", "dist");
const MIME: Record<string, string> = { ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".html": "text/html; charset=utf-8", ".json": "application/json", ".woff2": "font/woff2", ".woff": "font/woff", ".png": "image/png", ".ico": "image/x-icon", ".map": "application/json" };
const MAX_BODY = 256 * 1024;

/** Commands the owner page may start. Anything that spends, claims or prints secrets is deliberately not reachable from it. */
const OWNER_ALLOWED = new Set(["keys init", "plan create", "invite", "invite collect", "fund", "check-in", "heir change", "split change", "shards add", "inspect", "package export"]);

export interface WebOptions {
  /** Builds a fresh context for one command. `env` carries the in-memory passphrase. */
  makeCtx(parsed: ReturnType<typeof parseArgs>, env: Record<string, string | undefined>, capture: { onLine: (l: string) => void }): Ctx;
  /** Used to read plan and chain state for the pages. */
  baseCtx(env: Record<string, string | undefined>): Ctx;
  mode: "real" | "mock";
  relayerUrl?: string;
  token?: string;
  /** Extra fields for /api/status (the mock backend reports how many transactions it saw). */
  extraStatus?: () => Record<string, unknown>;
  /** Mock only: move the fake clock so demo timers can be walked through. */
  advanceClock?: (seconds: number) => void;
  /** Public Privy App ID for the optional wallet connect on the owner page. Never an app secret. */
  privyAppId?: string;
  /** Price sources for the notary report. Empty means valuation is reported as unavailable. */
  feeds?: () => PriceFeed[];
  /** Test switch only (HEIRLINE_SHORT_TIMERS=1): plans made from the page use short timers so a full claim can be tested in minutes. Not shown in the UI. */
  shortTimers?: boolean;
}

interface Job {
  done: boolean;
  lines: string[];
  results: Record<string, unknown>[];
  error?: string;
}

/**
 * Local companion for the owner page (/) and the heir page (/heir). It binds to 127.0.0.1, wraps the same CLI commands
 * (so the pages hold no crypto), and keeps the passphrase only in memory. Every API call needs the per-start token that
 * only the served pages know. Owner and heir pages use separate allow lists.
 */
export function createWebServer(o: WebOptions): { server: Server; token: string } {
  const token = o.token ?? randomBytes(16).toString("hex");
  let passphrase: string | undefined;
  const jobs = new Map<string, Job>();
  const env = () => ({ HEIRLINE_PASSPHRASE: passphrase });
  let busy = false;
  let challenge: number[] | undefined;

  const readBody = async (req: IncomingMessage): Promise<Record<string, unknown>> => {
    let size = 0;
    const chunks: Buffer[] = [];
    for await (const c of req) {
      size += (c as Buffer).length;
      if (size > MAX_BODY) throw new CliError("request too large");
      chunks.push(c as Buffer);
    }
    return chunks.length ? (JSON.parse(Buffer.concat(chunks).toString("utf8")) as Record<string, unknown>) : {};
  };

  /** Run one CLI command in the background and stream its lines into a job the page polls. */
  const startJob = (argv: string[]): string => {
    busy = true;
    const id = randomBytes(6).toString("hex");
    const job: Job = { done: false, lines: [], results: [] };
    jobs.set(id, job);
    void (async () => {
      try {
        const parsed = parseArgs(argv);
        const ctx = o.makeCtx(parsed, env(), { onLine: (l) => job.lines.push(l) });
        await run(ctx, parsed);
        job.results = ctx.out.results;
      } catch (e) {
        job.error = (e as Error).message;
      } finally {
        job.done = true;
        busy = false;
      }
    })();
    return id;
  };

  const heirPackagePath = (c: Ctx) => join(c.home, "heir.pkg.json");
  const backupMarker = (c: Ctx) => join(c.home, "heir.backup-ok");
  const need = (v: unknown, name: string): string => {
    if (typeof v !== "string" || !v) throw new CliError(`missing ${name}`);
    return v;
  };

  /** What the heir page shows: only shards from the heir's own package. No other heir, no plan totals, no percentages. */
  async function heirStatus() {
    const c = o.baseCtx(env());
    const hasKey = existsSync(keyPath(c, "heir"));
    const shards: Record<string, unknown>[] = [];
    if (passphrase && hasKey && existsSync(heirPackagePath(c))) {
      const seed = loadSeed(keyPath(c, "heir"), passphrase);
      const pkg = parsePackage(readFileSync(heirPackagePath(c), "utf8"));
      for (const s of pkg.shards) {
        const st = await c.reader.readState(s.address).catch(() => null);
        if (!st) {
          shards.push({ index: s.index, address: s.address, phase: "unknown" });
          continue;
        }
        const mine = bytesToHex(st.owner_hash) === bytesToHex(sha256(deriveKeypair(seed, "heir", s.index).publicKey));
        const claimOpenedAt = st.claim_opened_at == null ? null : Number(st.claim_opened_at);
        const lastSeen = Number(st.last_seen);
        const period = Number(st.period ?? 0);
        const grace = Number(st.grace ?? 0) + Number(st.delay_used ?? 0n);
        shards.push({
          index: s.index, address: s.address,
          phase: mine ? "yours" : claimOpenedAt !== null ? "claiming" : c.now() >= lastSeen + period ? "claimable" : "waiting",
          claimableAt: lastSeen + period, finishableAt: claimOpenedAt === null ? null : claimOpenedAt + grace,
          balance: mine && c.reader.balanceOf ? (await c.reader.balanceOf(s.address)).toString() : undefined, // only for shards you control
        });
      }
    }
    return {
      mode: o.mode, labels: c.out.o.labels, unlocked: passphrase !== undefined, hasKey, hasPackage: existsSync(heirPackagePath(c)),
      backupVerified: existsSync(backupMarker(c)), shards, busy, now: c.now(), ...(o.extraStatus?.() ?? {}),
    };
  }

  const server = createServer(async (req, res) => {
    const send = (code: number, data: unknown, type = "application/json") => {
      res.writeHead(code, { "content-type": type, "cache-control": "no-store", "x-content-type-options": "nosniff" });
      res.end(typeof data === "string" ? data : JSON.stringify(data));
    };
    try {
      const url = new URL(req.url ?? "/", "http://x");
      const host = req.headers.host ?? "";
      if (!/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(host)) return send(403, { error: "local access only" });
      if (req.method === "GET" && url.pathname === "/api/labels") return send(200, { labels: o.baseCtx({}).out.o.labels });
      if (req.method === "GET" && !url.pathname.startsWith("/api/")) {
        const root = resolve(PUBLIC);
        if (!existsSync(join(root, "index.html"))) return send(503, "The web app is not built. Run: make ui-build", "text/plain; charset=utf-8");
        const file = resolve(root, "." + decodeURIComponent(url.pathname));
        if (file.startsWith(root + sep) && existsSync(file) && statSync(file).isFile() && extname(file) !== ".html") {
          res.writeHead(200, { "content-type": MIME[extname(file)] ?? "application/octet-stream", "cache-control": "no-store", "x-content-type-options": "nosniff" });
          return res.end(readFileSync(file));
        }
        // Any other page path is a route of the single-page app. The token is only put into this document.
        return send(200, readFileSync(join(root, "index.html"), "utf8").replace("__TOKEN__", token), "text/html; charset=utf-8");
      }
      if (req.headers["x-heirline-token"] !== token) return send(403, { error: "missing or wrong token" });

      if (req.method === "GET" && url.pathname === "/api/config") return send(200, { privyAppId: o.privyAppId ?? null });
      if (req.method === "GET" && url.pathname === "/api/status") {
        const c = o.baseCtx(env());
        const hasKey = existsSync(join(c.home, "owner.key"));
        let plan: unknown = null;
        const shards: Record<string, unknown> = {};
        if (existsSync(planPath(c))) {
          const p = loadPlan(planPath(c));
          plan = p;
          for (const h of p.heirs) {
            for (const s of h.shards) {
              if (!s.address) continue;
              const st = await c.reader.readState(s.address).catch(() => null);
              if (st) shards[s.address] = { lastSeen: Number(st.last_seen), nonce: st.nonce.toString(), period: Number(st.period ?? p.period) };
            }
          }
        }
        return send(200, { mode: o.mode, labels: c.out.o.labels, unlocked: passphrase !== undefined, hasKey, plan, shards, relayerUrl: o.relayerUrl ?? c.relayerUrl ?? null, busy, now: c.now(), ...(o.extraStatus?.() ?? {}) });
      }
      if (req.method === "GET" && url.pathname === "/api/heir/status") return send(200, await heirStatus());
      if (req.method === "GET" && url.pathname.startsWith("/api/job/")) {
        const j = jobs.get(url.pathname.slice("/api/job/".length));
        return j ? send(200, j) : send(404, { error: "unknown job" });
      }
      if (req.method !== "POST") return send(404, { error: "not found" });
      const b = await readBody(req);

      if (url.pathname === "/api/unlock") {
        if (typeof b.passphrase !== "string" || b.passphrase.length < 8) return send(400, { error: "passphrase must be at least 8 characters" });
        passphrase = b.passphrase;
        return send(200, { ok: true });
      }
      if (url.pathname === "/api/mock/advance") {
        if (o.mode !== "mock" || !o.advanceClock) return send(404, { error: "not found" });
        o.advanceClock(Number(b.seconds));
        return send(200, { ok: true });
      }

      // ---- notary page: read-only, needs no passphrase and no key
      if (url.pathname === "/api/notary/verify") {
        const c = o.baseCtx({});
        const doc = JSON.parse(need(b.text, "package text")) as { version?: number; heirs?: { shards: ShardEntry[] }[]; shards?: ShardEntry[] };
        if (doc.version !== 1) throw new CliError("unsupported package version");
        const shards: ShardEntry[] = doc.heirs ? doc.heirs.flatMap((h) => h.shards) : (doc.shards ?? []);
        if (shards.length === 0) throw new CliError("the package lists no shards");
        const checks = await verifyShards(shards, { heirCommit: async (a) => (await c.reader.readState(a).catch(() => null))?.heir_commit ?? null });
        const balances = await Promise.all(shards.map(async (s) => ({ address: s.address, stroops: c.reader.balanceOf ? (await c.reader.balanceOf(s.address).catch(() => 0n)).toString() : "0" })));
        const total = balances.reduce((a, x) => a + BigInt(x.stroops), 0n);
        const feeds = o.feeds?.() ?? [];
        const valuation = feeds.length ? await valueWithFeeds(feeds, { now: c.now() }) : { price: null, used: [], excluded: [], note: "no price source configured, so no value is shown" };
        const xlm = Number(total) / 1e7;
        return send(200, {
          generatedAt: new Date(c.now() * 1000).toISOString(), network: c.networkName, labels: c.out.o.labels,
          verification: checks, allMatch: checks.every((x) => x.ok), balances, totalXlm: xlm,
          valuation: { ...valuation, quote: "USD", value: valuation.price === null ? null : xlm * valuation.price },
        });
      }
      if (!passphrase) return send(400, { error: "unlock first" });
      const c = o.baseCtx(env());

      // ---- owner page
      if (url.pathname === "/api/backup") {
        // Words leave the server only on this explicit click, once, never logged.
        return send(200, { words: seedToWords(loadSeed(keyPath(c, "owner"), passphrase)) });
      }
      if (url.pathname === "/api/cmd") {
        const argv = b.argv;
        if (!Array.isArray(argv) || argv.some((x) => typeof x !== "string")) return send(400, { error: "argv must be a string array" });
        const parsed = parseArgs(argv as string[]);
        const key = parsed.positionals.slice(0, 2).join(" ");
        if (!OWNER_ALLOWED.has(key) && !OWNER_ALLOWED.has(parsed.positionals[0])) return send(403, { error: `command not available in the browser: ${key || parsed.positionals[0]}` });
        if (busy) return send(409, { error: "another command is still running" });
        const run_ = o.shortTimers && key === "plan create" && !(argv as string[]).includes("--demo") ? [...(argv as string[]), "--demo"] : (argv as string[]);
        return send(202, { jobId: startJob(run_) });
      }

      // ---- heir page
      if (url.pathname.startsWith("/api/heir/")) {
        const action = url.pathname.slice("/api/heir/".length);
        const startHeir = (argv: string[]) => (busy ? send(409, { error: "another command is still running" }) : send(202, { jobId: startJob(argv) }));
        const pkg = ["--package", heirPackagePath(c)];
        switch (action) {
          case "accept": return startHeir(["invite", "accept", need(b.link, "link")]);
          case "find": return startHeir(["scan", "--role", "heir", "--out", heirPackagePath(c)]);
          case "package": {
            parsePackage(need(b.text, "package text")); // validates the version and shape before saving
            writeFileSync(heirPackagePath(c), need(b.text, "package text"));
            return send(200, { ok: true });
          }
          case "claim": {
            const verb = need(b.action, "action");
            if (verb !== "open" && verb !== "finish") return send(400, { error: "action must be open or finish" });
            return startHeir(["claim", verb, ...pkg, "--shard", need(b.shard, "shard")]);
          }
          case "spend": {
            if (!c.nativeToken) throw new CliError("no token configured for this network");
            const stroops = parseAmount(need(b.amountXlm, "amount")).toString();
            return startHeir(["spend", "--as", "heir", ...pkg, "--shard", need(b.shard, "shard"), "--token", c.nativeToken, "--to", need(b.to, "destination"), "--amount", stroops]);
          }
          case "set-heir": return startHeir(["shard", "set-heir", ...pkg, "--shard", need(b.shard, "shard"), "--commit", need(b.commit, "commitment")]);
          case "commitment": return startHeir(["heir", "commitment", "--index", String(b.index ?? 0)]);
          case "backup": return send(200, { words: seedToWords(loadSeed(keyPath(c, "heir"), passphrase)) });
          case "backup-challenge": {
            challenge = [0, 0, 0].map(() => randomInt(1, 25)).sort((x, y) => x - y);
            return send(200, { positions: [...new Set(challenge)] });
          }
          case "backup-check": {
            const words = seedToWords(loadSeed(keyPath(c, "heir"), passphrase)).split(" ");
            const answers = (b.answers ?? {}) as Record<string, string>;
            const ok = !!challenge && [...new Set(challenge)].every((pos) => (answers[String(pos)] ?? "").trim().toLowerCase() === words[pos - 1]);
            if (ok) writeFileSync(backupMarker(c), "ok");
            return send(200, { ok });
          }
        }
      }
      return send(404, { error: "not found" });
    } catch (e) {
      return send(e instanceof CliError ? 400 : 500, { error: (e as Error).message });
    }
  });
  return { server, token };
}
