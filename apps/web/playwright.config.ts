import { defineConfig } from "@playwright/test";

const server = (port: number) => ({
  command: `HEIRLINE_SHORT_TIMERS=1 HEIRLINE_PRIVY_APP_ID= HEIRLINE_WEB_MODE=mock PORT=${port} ./node_modules/.bin/tsx src/main.ts`,
  url: `http://127.0.0.1:${port}/`,
  reuseExistingServer: false,
  timeout: 60_000,
});

// Real testnet UI run (slow, spends testnet XLM, needs funded stellar aliases). Only when asked for: RUN_TESTNET=1 (see mk/web-testnet.mk).
const testnet = process.env.RUN_TESTNET === "1";
const realServer = (port: number) => ({
  command: `HEIRLINE_SHORT_TIMERS=1 HEIRLINE_HOME=$(mktemp -d) PORT=${port} ./node_modules/.bin/tsx src/main.ts`,
  url: `http://127.0.0.1:${port}/`,
  reuseExistingServer: false,
  timeout: 90_000,
});

// Each spec gets its own server (and so its own mock chain and home) so they cannot affect each other.
export default defineConfig({
  testDir: "e2e",
  timeout: 120_000,
  workers: 1,
  projects: [
    { name: "owner", testMatch: /(owner|landing)\.spec/, use: { baseURL: "http://127.0.0.1:8799" } },
    { name: "heir", testMatch: /heir\.spec/, use: { baseURL: "http://127.0.0.1:8798" } },
    { name: "notary", testMatch: /notary\.spec/, use: { baseURL: "http://127.0.0.1:8797" } },
    // passkeys cannot be scoped to an IP address, so this project opens the page as localhost
    { name: "passkey", testMatch: /passkey\.spec/, use: { baseURL: "http://localhost:8796" } },
    { name: "testnet", testMatch: /testnet\.spec/, timeout: 1_200_000, use: { baseURL: "http://127.0.0.1:8795" } },
  ].filter((p) => (p.name === "testnet") === testnet),
  webServer: testnet ? [realServer(8795)] : [server(8799), server(8798), server(8797), server(8796)],
});
