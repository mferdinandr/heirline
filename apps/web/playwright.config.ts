import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "e2e",
  timeout: 120_000,
  workers: 1,
  use: { baseURL: "http://127.0.0.1:8799" },
  webServer: {
    command: "HEIRLINE_WEB_MODE=mock PORT=8799 ./node_modules/.bin/tsx src/main.ts",
    url: "http://127.0.0.1:8799/",
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
