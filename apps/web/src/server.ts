import { randomBytes } from "node:crypto";
import { createServer, type IncomingMessage, type Server } from "node:http";
import { readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs, planPath, type Ctx } from "@heirline/cli";
import { loadPlan } from "@heirline/cli";
import { run } from "@heirline/cli";
import { CliError } from "@heirline/cli";

const PUBLIC = join(dirname(fileURLToPath(import.meta.url)), "..", "public");
const MAX_BODY = 64 * 1024;

/** Commands the page may start. Everything else (keys backup, spend, claim...) is deliberately not reachable from the browser. */
const ALLOWED = new Set(["keys init", "plan create", "invite", "invite collect", "fund", "check-in", "heir change", "split change", "shards add", "inspect", "package export"]);

export interface WebOptions {
  /** Builds a fresh context for one command. `env` carries the in-memory passphrase. */
  makeCtx(parsed: ReturnType<typeof parseArgs>, env: Record<string, string | undefined>, capture: { onLine: (l: string) => void }): Ctx;
  /** Used to read plan and chain state for the dashboard. */
  baseCtx(env: Record<string, string | undefined>): Ctx;
  mode: "real" | "mock";
  relayerUrl?: string;
  token?: string;
  /** Extra fields for /api/status (the mock backend reports how many transactions it saw). */
  extraStatus?: () => Record<string, unknown>;
}

interface Job {
  done: boolean;
  lines: string[];
  results: Record<string, unknown>[];
  error?: string;
}

/**
 * Local companion for the owner page. It binds to 127.0.0.1, wraps the same CLI commands (so the page holds no crypto),
 * and keeps the passphrase only in memory. Every POST needs the per-start token that only the served page knows.
 */
export function createWebServer(o: WebOptions): { server: Server; token: string } {
  const token = o.token ?? randomBytes(16).toString("hex");
  let passphrase: string | undefined;
  const jobs = new Map<string, Job>();
  const env = () => ({ HEIRLINE_PASSPHRASE: passphrase });
  let busy = false;

  const body = async (req: IncomingMessage): Promise<Record<string, unknown>> => {
    let size = 0;
    const chunks: Buffer[] = [];
    for await (const c of req) {
      size += (c as Buffer).length;
      if (size > MAX_BODY) throw new CliError("request too large");
      chunks.push(c as Buffer);
    }
    return chunks.length ? (JSON.parse(Buffer.concat(chunks).toString("utf8")) as Record<string, unknown>) : {};
  };

  const server = createServer(async (req, res) => {
    const send = (code: number, data: unknown, type = "application/json") => {
      res.writeHead(code, { "content-type": type, "cache-control": "no-store", "x-content-type-options": "nosniff" });
      res.end(typeof data === "string" ? data : JSON.stringify(data));
    };
    try {
      const url = new URL(req.url ?? "/", "http://x");
      const host = req.headers.host ?? "";
      if (!/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(host)) return send(403, { error: "local access only" });
      if (req.method === "GET" && (url.pathname === "/" || url.pathname === "/index.html")) {
        return send(200, readFileSync(join(PUBLIC, "index.html"), "utf8").replace("__TOKEN__", token), "text/html; charset=utf-8");
      }
      if (req.method === "GET" && url.pathname === "/app.js") return send(200, readFileSync(join(PUBLIC, "app.js"), "utf8"), "text/javascript; charset=utf-8");
      if (req.headers["x-heirline-token"] !== token) return send(403, { error: "missing or wrong token" });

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
      if (req.method === "GET" && url.pathname.startsWith("/api/job/")) {
        const j = jobs.get(url.pathname.slice("/api/job/".length));
        return j ? send(200, j) : send(404, { error: "unknown job" });
      }
      if (req.method !== "POST") return send(404, { error: "not found" });
      const b = await body(req);

      if (url.pathname === "/api/unlock") {
        if (typeof b.passphrase !== "string" || b.passphrase.length < 8) return send(400, { error: "passphrase must be at least 8 characters" });
        passphrase = b.passphrase;
        return send(200, { ok: true });
      }
      if (url.pathname === "/api/backup") {
        // The only place the words leave the server: an explicit click, shown once, never logged.
        if (!passphrase) return send(400, { error: "unlock first" });
        const { loadSeed, keyPath } = await import("@heirline/cli");
        const { seedToWords } = await import("@heirline/core");
        const c = o.baseCtx(env());
        return send(200, { words: seedToWords(loadSeed(keyPath(c, "owner"), passphrase)) });
      }
      if (url.pathname === "/api/cmd") {
        if (!passphrase) return send(400, { error: "unlock first" });
        const argv = b.argv;
        if (!Array.isArray(argv) || argv.some((x) => typeof x !== "string")) return send(400, { error: "argv must be a string array" });
        const parsed = parseArgs(argv as string[]);
        const key = parsed.positionals.slice(0, 2).join(" ");
        const one = parsed.positionals[0];
        if (!ALLOWED.has(key) && !ALLOWED.has(one)) return send(403, { error: `command not available in the browser: ${key || one}` });
        if (busy) return send(409, { error: "another command is still running" });
        busy = true;
        const id = randomBytes(6).toString("hex");
        const job: Job = { done: false, lines: [], results: [] };
        jobs.set(id, job);
        void (async () => {
          try {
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
        return send(202, { jobId: id });
      }
      return send(404, { error: "not found" });
    } catch (e) {
      return send(e instanceof CliError ? 400 : 500, { error: (e as Error).message });
    }
  });
  return { server, token };
}
