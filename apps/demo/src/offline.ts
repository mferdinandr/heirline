import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Keypair } from "@stellar/stellar-sdk";
import { parseArgs, run } from "@heirline/cli";
import { createMockBackend } from "@heirline/web";
import type { Who, World } from "./world.js";

/** The nine scenarios on the in-memory chain from `@heirline/web`. Everything is MOCK; nothing leaves this process. */
export async function offlineWorld(): Promise<World> {
  const root = mkdtempSync(join(tmpdir(), "heirline-demo-"));
  const homes: Record<Who, string> = { owner: join(root, "owner"), alice: join(root, "alice"), bob: join(root, "bob") };
  const b = await createMockBackend(homes.owner);
  const hashes: World["hashes"] = [];
  const w: World = {
    mode: "offline",
    labels: ["MOCK chain, MOCK pool and MOCK relayer (nothing real, signatures not verified)", "DEMO timers (60 s period, 40 s grace) on a fake clock"],
    async cli(who, ...argv) {
      const lines: string[] = [];
      const parsed = parseArgs([...argv, "--home", homes[who]]);
      const ctx = b.makeCtx(parsed, { HEIRLINE_PASSPHRASE: `${who} demo passphrase` }, { onLine: (l) => void lines.push(l) }, homes[who]);
      const inner = ctx.submitter;
      ctx.submitter = {
        ...inner,
        submit: async (req) => { const h = await inner.submit(req); hashes.push({ what: `${argv.join(" ")} (${who})`, shard: req.vault, hash: h }); return h; },
        createShard: async (q) => { const r = await inner.createShard(q); hashes.push({ what: "create shard", shard: r.shard, hash: r.hash }); return r; },
      };
      await run(ctx, parsed);
      return lines.join("\n");
    },
    advance: async (s) => b.advance(s),
    state: async (a) => { const st = b.states.get(a); if (!st) throw new Error(`no such shard ${a}`); return st; },
    balance: async (a) => b.balance(a),
    home: (who) => homes[who],
    nativeToken: b.nativeToken,
    destination: () => Keypair.random().publicKey(),
    hashes,
    note: (t) => console.log(`     note: ${t}`),
    close: () => void b.close(),
  };
  return w;
}
