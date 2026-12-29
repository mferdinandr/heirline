import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "@playwright/test";

const PASS = "notary test passphrase";

test("notary verifies a plan view, flags a changed commitment, and exports a report", async ({ page, request, baseURL }) => {
  const html = await (await request.get(baseURL! + "/app")).text();
  const headers = { "x-heirline-token": /data-token="([0-9a-f]{32})"/.exec(html)![1] };
  const post = async (path: string, data: unknown) => (await request.post(baseURL! + path, { headers, data })).json();
  const cmd = async (...argv: string[]) => {
    const { jobId } = await post("/api/cmd", { argv });
    for (let i = 0; i < 300; i++) {
      const j = await (await request.get(`${baseURL}/api/job/${jobId}`, { headers })).json();
      if (j.done) { expect(j.error, argv.join(" ")).toBeUndefined(); return j.lines as string[]; }
      await new Promise((r) => setTimeout(r, 100));
    }
    throw new Error("job timeout");
  };
  const linkOf = (l: string[]) => l.find((x) => x.length > 100 && !x.includes(" "))!;

  await post("/api/unlock", { passphrase: PASS });
  await cmd("keys", "init");
  await cmd("plan", "create", "--total", "4", "--heirs", "alice:50,bob:50", "--denominations", "1", "--demo", "--yes");
  for (const h of ["alice", "bob"]) execFileSync("./node_modules/.bin/tsx", ["e2e/accept.ts", linkOf(await cmd("invite", "--heir", h)), mkdtempSync(join(tmpdir(), `${h}-`))], { encoding: "utf8" });
  await cmd("invite", "collect", "--yes");
  await cmd("fund", "--yes");
  const view = join(mkdtempSync(join(tmpdir(), "notary-")), "view.json");
  await cmd("package", "export", "--notary", "--out", view);
  const text = readFileSync(view, "utf8");

  await page.goto("/notary");
  await expect(page.locator("#limits")).toContainText("Not a legal will");
  await expect(page.locator("#labels")).toContainText("MOCK");
  await expect(page.locator("input[type=password]")).toHaveCount(0);

  await page.fill("#pkg", text);
  await page.click("#verify-btn");
  await expect(page.locator("#summary")).toHaveText("Every shard matches the plan.");
  await expect(page.locator("#rows tr")).toHaveCount(4);
  await expect(page.locator("#rows")).not.toContainText("FLAGGED");
  await expect(page.locator("#value")).toContainText("USD");
  await expect(page.locator("#feeds")).toContainText("excluded (outlier): MOCK-C");

  const [download] = await Promise.all([page.waitForEvent("download"), page.click("#export-btn")]);
  const report = JSON.parse(readFileSync((await download.path())!, "utf8"));
  expect(report.network).toBe("testnet");
  expect(report.generatedAt).toMatch(/^\d{4}-\d\d-\d\dT/);
  expect(report.balances).toHaveLength(4);
  expect(report.allMatch).toBe(true);
  expect(report.verification).toHaveLength(4);

  // one changed commitment is flagged, and only that shard
  const doc = JSON.parse(text);
  const s = doc.heirs[1].shards[0];
  s.commitmentHex = (s.commitmentHex[0] === "0" ? "1" : "0") + s.commitmentHex.slice(1);
  await page.fill("#pkg", JSON.stringify(doc));
  await page.click("#verify-btn");
  await expect(page.locator("#summary")).toContainText("MISMATCH");
  await expect(page.locator("#rows .bad")).toHaveCount(1);
  await expect(page.locator("#rows .bad")).toContainText("commitment-differs");
});
