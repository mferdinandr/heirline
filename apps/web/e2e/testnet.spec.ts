// The real thing: owner, heir and notary pages driving the real contracts, the real pool and the real oracle on Stellar testnet.
// Slow (several minutes of real DEMO timers) and spends testnet XLM. Run with `make web-testnet`.
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "@playwright/test";

const PASS = "testnet ui passphrase";
const SLOW = { timeout: 240_000 };

test("owner, heir and notary pages on real testnet", async ({ page, request, baseURL }) => {
  const html = await (await request.get(baseURL! + "/app")).text();
  const headers = { "x-heirline-token": /data-token="([0-9a-f]{32})"/.exec(html)![1] };
  const post = async (path: string, data: unknown) => (await request.post(baseURL! + path, { headers, data })).json();
  const cmd = async (...argv: string[]) => {
    const { jobId } = await post("/api/cmd", { argv });
    for (let i = 0; i < 3000; i++) {
      const j = await (await request.get(`${baseURL}/api/job/${jobId}`, { headers })).json();
      if (j.done) { expect(j.error, argv.join(" ")).toBeUndefined(); return j.lines as string[]; }
      await new Promise((r) => setTimeout(r, 500));
    }
    throw new Error("job timeout");
  };
  const linkOf = (l: string[]) => l.find((x) => x.length > 100 && !x.includes(" "))!;
  const dest = execFileSync("stellar", ["keys", "address", "heirline-dev"], { encoding: "utf8" }).trim();

  // labels say testnet, never MOCK
  await page.goto("/app");
  await expect(page.locator("#labels")).toContainText("testnet");
  await expect(page.locator("#labels")).not.toContainText("MOCK");

  await post("/api/unlock", { passphrase: PASS });
  await cmd("keys", "init");
  await cmd("plan", "create", "--total", "4", "--heirs", "alice:50,bob:50", "--denominations", "1", "--demo", "--yes");
  const aliceLink = linkOf(await cmd("invite", "--heir", "alice"));
  const bobLink = linkOf(await cmd("invite", "--heir", "bob"));
  execFileSync("./node_modules/.bin/tsx", ["e2e/accept.ts", bobLink, mkdtempSync(join(tmpdir(), "bob-"))], { encoding: "utf8" });

  // heir page: accept with no wallet
  await page.goto("/heir");
  await expect(page.locator("#labels")).not.toContainText("MOCK");
  await page.fill("#pass", PASS);
  await page.click("#unlock-btn");
  await page.fill("#link", aliceLink);
  await page.click("#accept-btn");
  await expect(page.locator("#accept-out")).toContainText("2 commitment(s) sent", SLOW);

  // owner funds through the real pool
  await cmd("invite", "collect", "--yes");
  await cmd("fund", "--yes");
  await cmd("check-in");

  await page.click("#find-btn");
  await expect(page.locator("#shard-rows tr")).toHaveCount(2, SLOW);
  await expect(page.locator("body")).not.toContainText("bob");

  // real DEMO timer: the page flips to claimable by itself after the 60 s period
  await expect(page.locator("#shard-rows tr").first()).toContainText("claimable", { timeout: 180_000 });
  await page.locator("#shard-rows tr").first().getByRole("button", { name: "Open claim" }).click();
  await expect(page.locator("#claim-out")).toContainText("claim opened", SLOW);
  // grace is 40 s of real time
  await page.waitForTimeout(50_000);
  await page.locator("#shard-rows tr").first().getByRole("button", { name: "Finish claim" }).click();
  await expect(page.locator("#claim-out")).toContainText("moved to your key", SLOW);
  await expect(page.locator("#shard-rows tr").first()).toContainText("you control this shard", SLOW);
  await expect(page.locator("#shard-rows tr").first()).toContainText("1.0000000 XLM", SLOW);

  await page.fill("#to", dest);
  await page.fill("#amount", "0.5");
  await page.click("#spend-btn");
  await expect(page.locator("#use-out")).toContainText("spent from", SLOW);
  await expect(page.locator("#shard-rows tr").first()).toContainText("0.5000000 XLM", SLOW);

  // notary page: bob's untouched shards match, alice's taken-over shards are flagged, a live oracle is read
  const view = join(mkdtempSync(join(tmpdir(), "notary-")), "view.json");
  await cmd("package", "export", "--notary", "--out", view);
  await page.goto("/notary");
  await expect(page.locator("#labels")).not.toContainText("MOCK");
  await page.fill("#pkg", readFileSync(view, "utf8"));
  await page.click("#verify-btn");
  await expect(page.locator("#summary")).toContainText("MISMATCH", SLOW);
  await expect(page.locator("#rows tr")).toHaveCount(4);
  await expect(page.locator("#rows .bad")).toHaveCount(1); // only the shard alice finished changed hands; her other shard and bob's two still match
  await expect(page.locator("#feeds")).toContainText("Reflector");
});
