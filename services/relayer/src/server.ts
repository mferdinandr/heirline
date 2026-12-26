import { createServer, type IncomingMessage, type Server } from "node:http";
import { hexToBytes } from "@noble/hashes/utils.js";
import { Keypair } from "@stellar/stellar-sdk";
import { Chain } from "./chain.js";
import { JitterQueue } from "./queue.js";
import { InviteInbox, InviteUnknown } from "./invites.js";
import { InviteExpired, InviteUsed } from "@heirline/core";
import { PolicyError, precheck, RateLimiter, type SubmitRequest } from "./policy.js";

export interface RelayerOptions {
  chain: Chain;
  factory?: string;
  queue?: JitterQueue;
  invites?: InviteInbox;
  limiter?: RateLimiter;
  network: string;
  now?: () => number;
}

const MAX_BODY = 256 * 1024;

async function readJson(req: IncomingMessage): Promise<unknown> {
  let size = 0;
  const chunks: Buffer[] = [];
  for await (const c of req) {
    size += (c as Buffer).length;
    if (size > MAX_BODY) throw new PolicyError("too_large", "request body too large");
    chunks.push(c as Buffer);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new PolicyError("bad_request", "body is not valid JSON");
  }
}

/**
 * HTTP relayer. It pays fees and submits pre-signed vault actions. It holds no user key and has no authority over funds:
 * the contract verifies the ML-DSA signature, so a relayer can only submit what an owner, heir or guardian already signed.
 */
export function createRelayer(o: RelayerOptions): { server: Server; tick: () => Promise<void>; queue: JitterQueue } {
  const now = o.now ?? Date.now;
  const queue = o.queue ?? new JitterQueue();
  const limiter = o.limiter ?? new RateLimiter(30, 60_000);
  const invites = o.invites ?? new InviteInbox();
  const history = new Map<string, string>(); // queue id -> tx hash or error, for /status/:id

  const run = async (r: SubmitRequest) => {
    const state = await o.chain.readState(r.vault);
    precheck(r, state, o.chain.passphrase, Math.floor(now() / 1000));
    return o.chain.submitAction(r);
  };

  const tick = async () => {
    for (const item of queue.due(now())) {
      queue.remove(item.id);
      try {
        history.set(item.id, `tx:${await run(item.request)}`);
      } catch (e) {
        history.set(item.id, `error:${(e as Error).message}`);
      }
    }
  };

  const server = createServer(async (req, res) => {
    const send = (code: number, body: unknown) => {
      res.writeHead(code, { "content-type": "application/json", "access-control-allow-origin": "*", "access-control-allow-headers": "content-type" });
      res.end(JSON.stringify(body, (_k, v) => (typeof v === "bigint" ? v.toString() : v)));
    };
    try {
      if (req.method === "OPTIONS") return send(204, {});
      const url = new URL(req.url ?? "/", "http://x");
      if (req.method === "GET" && url.pathname === "/status") {
        return send(200, { relayer: true, network: o.network, feePayer: o.chain.payerAddress, queued: queue.size, custody: "none", note: "Pays fees only. Holds no user key." });
      }
      if (req.method === "GET" && url.pathname.startsWith("/status/")) {
        const id = url.pathname.slice("/status/".length);
        return send(200, { id, result: history.get(id) ?? (queue.list().some((i) => i.id === id) ? "queued" : "unknown") });
      }
      if (url.pathname.startsWith("/invite/")) {
        const id = url.pathname.split("/")[2];
        if (req.method === "GET") return send(200, invites.get(id));
        if (req.method === "DELETE") return (invites.revoke(id), send(200, { revoked: true }));
      }
      if (req.method !== "POST") return send(404, { error: "not_found" });
      if (!limiter.allow(req.socket.remoteAddress ?? "?", now())) return send(429, { error: "rate_limited" });
      const body = (await readJson(req)) as Record<string, unknown>;
      if (url.pathname === "/submit") {
        const r = body as unknown as SubmitRequest;
        if (typeof r.vault !== "string" || typeof r.method !== "string" || typeof r.params !== "object") throw new PolicyError("bad_request", "need vault, method, params");
        const state = await o.chain.readState(r.vault);
        precheck(r, state, o.chain.passphrase, Math.floor(now() / 1000)); // reject early, even when queued
        if (r.windowSeconds && r.windowSeconds > 0) {
          const item = queue.enqueue(r, now());
          return send(202, { queued: true, id: item.id, runAt: item.runAt });
        }
        return send(200, { txHash: await o.chain.submitAction(r) });
      }
      if (url.pathname === "/invite") {
        try {
          invites.register(String(body.id), Number(body.exp), Math.floor(now() / 1000));
        } catch (e) {
          throw new PolicyError("bad_request", (e as Error).message);
        }
        return send(200, { registered: true });
      }
      if (/^\/invite\/[0-9a-f]{32}\/response$/.test(url.pathname)) {
        invites.submit(url.pathname.split("/")[2], body.sealed, Math.floor(now() / 1000));
        return send(200, { accepted: true });
      }
      if (url.pathname === "/shard") {
        if (!o.factory) throw new PolicyError("not_configured", "no factory configured");
        const hex = (k: string, len: number) => {
          const v = body[k];
          if (typeof v !== "string" || v.length !== len * 2 || !/^[0-9a-f]+$/.test(v)) throw new PolicyError("bad_request", `${k} must be ${len} bytes of hex`);
          return hexToBytes(v);
        };
        const period = BigInt(String(body.period));
        const grace = BigInt(String(body.grace));
        if (period <= 0n || grace <= 0n) throw new PolicyError("bad_request", "period and grace must be positive");
        const r = await o.chain.createShard(o.factory, { salt: hex("salt", 32), ownerHash: hex("owner_hash", 32), heirCommit: hex("heir_commit", 32), period, grace });
        return send(200, r);
      }
      return send(404, { error: "not_found" });
    } catch (e) {
      if (e instanceof InviteUnknown) return send(404, { error: "invite_unknown", message: e.message });
      if (e instanceof InviteExpired) return send(410, { error: "invite_expired", message: e.message });
      if (e instanceof InviteUsed) return send(409, { error: "invite_used", message: e.message });
      if (e instanceof PolicyError) return send(e.code === "too_large" ? 413 : 400, { error: e.code, message: e.message });
      return send(502, { error: "chain_error", message: (e as Error).message });
    }
  });
  return { server, tick, queue };
}

// Run with `tsx src/server.ts`. Config from environment; the fee payer secret is never logged.
if (import.meta.url === `file://${process.argv[1]}`) {
  const secret = process.env.RELAYER_SECRET;
  if (!secret) throw new Error("set RELAYER_SECRET to a funded testnet fee-payer secret (not a vault key)");
  const network = process.env.NETWORK ?? "testnet";
  const passphrase = process.env.NETWORK_PASSPHRASE ?? "Test SDF Network ; September 2015";
  const chain = new Chain(process.env.RPC_URL ?? "https://soroban-testnet.stellar.org", passphrase, Keypair.fromSecret(secret));
  const { server, tick } = createRelayer({ chain, factory: process.env.FACTORY_ID, network, queue: new JitterQueue(process.env.QUEUE_FILE) });
  setInterval(() => void tick(), 1000);
  const port = Number(process.env.PORT ?? 8787);
  server.listen(port, "127.0.0.1", () => console.log(`relayer on http://127.0.0.1:${port} network=${network} feePayer=${chain.payerAddress}`));
}
