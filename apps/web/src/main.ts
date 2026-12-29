// Owner web app companion. Usage: tsx src/main.ts   (Stellar testnet; HEIRLINE_WEB_MODE=mock exists only as a test double for the automated browser tests)
import { homedir } from "node:os";
import { join } from "node:path";
import { buildCtx, parseArgs } from "@heirline/cli";
import { createMockBackend } from "./mock.js";
import { createRealBackend } from "./real.js";
import { createWebServer } from "./server.js";

// Optional local settings (gitignored): HEIRLINE_PRIVY_APP_ID=<public app id>. Never put a Privy app secret here: this app does not use one.
for (const f of ["../../../.env", "../.env.local"]) { try { process.loadEnvFile(new URL(f, import.meta.url)); } catch { /* file not present */ } }

const port = Number(process.env.PORT ?? 8788);
const mock = process.env.HEIRLINE_WEB_MODE === "mock";
const home = process.env.HEIRLINE_HOME ?? join(homedir(), ".heirline");

if (mock) {
  const b = await createMockBackend(process.env.HEIRLINE_HOME);
  const { server } = createWebServer({ mode: "mock", makeCtx: b.makeCtx, baseCtx: b.baseCtx, relayerUrl: b.relayerUrl, extraStatus: () => ({ mockStats: b.stats() }), advanceClock: b.advance, feeds: b.feeds, privyAppId: process.env.HEIRLINE_PRIVY_APP_ID, shortTimers: process.env.HEIRLINE_SHORT_TIMERS === "1" });
  server.listen(port, "127.0.0.1", () => console.log(`Heirline owner page (MOCK backend, nothing is real): http://127.0.0.1:${port}  heir page: http://127.0.0.1:${port}/heir  notary page: http://127.0.0.1:${port}/notary  relayer ${b.relayerUrl}  home ${b.home}`));
} else {
  const real = await createRealBackend(process.env);
  const base = { ...process.env, ...real.childEnv, HEIRLINE_HOME: home };
  const parse = (extra: string[] = []) => parseArgs(["--home", home, ...extra]);
  const { server } = createWebServer({
    mode: "real",
    relayerUrl: real.relayerUrl,
    feeds: real.feeds,
    privyAppId: process.env.HEIRLINE_PRIVY_APP_ID,
    shortTimers: process.env.HEIRLINE_SHORT_TIMERS === "1",
    makeCtx: (parsed, env, cap) => buildCtx(parsed, { ...base, ...env }, { capture: true, onLine: cap.onLine }),
    baseCtx: (env) => buildCtx(parse(), { ...base, ...env }, { capture: true }),
  });
  server.listen(port, "127.0.0.1", () => console.log(`Heirline owner page: http://127.0.0.1:${port}  heir page: http://127.0.0.1:${port}/heir  (testnet, local only; relayer ${real.relayerUrl})`));
}
