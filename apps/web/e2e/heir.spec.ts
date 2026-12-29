import { execFileSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test, type APIRequestContext } from "@playwright/test";

const PASS = "heir test passphrase";

/** Owner-side calls go through the same local API the owner page uses. */
async function ownerApi(request: APIRequestContext, base: string) {
  const html = await (await request.get(base + "/app")).text();
  const token = /data-token="([0-9a-f]{32})"/.exec(html)![1];
  const headers = { "x-heirline-token": token };
  const post = async (path: string, data: unknown) => (await request.post(base + path, { headers, data })).json();
  const get = async (path: string) => (await request.get(base + path, { headers })).json();
  const cmd = async (...argv: string[]) => {
    const { jobId } = await post("/api/cmd", { argv });
    for (let i = 0; i < 300; i++) {
      const j = await get(`/api/job/${jobId}`);
      if (j.done) {
        expect(j.error, argv.join(" ")).toBeUndefined();
        return j.lines as string[];
      }
      await new Promise((r) => setTimeout(r, 100));
    }
    throw new Error("job timeout");
  };
  return { post, get, cmd };
}
const linkOf = (lines: string[]) => lines.find((l) => l.length > 100 && !l.includes(" "))!;

test("heir accepts with no wallet, sees only own shards, claims on demo timers, then spends", async ({ page, request, baseURL }) => {
  const o = await ownerApi(request, baseURL!);
  await o.post("/api/unlock", { passphrase: PASS });
  await o.cmd("keys", "init");
  await o.cmd("plan", "create", "--total", "4", "--heirs", "alice:50,bob:50", "--denominations", "1", "--demo", "--yes");
  const aliceLink = linkOf(await o.cmd("invite", "--heir", "alice"));
  const bobLink = linkOf(await o.cmd("invite", "--heir", "bob"));
  // bob accepts on his own device (separate home); alice uses the page below
  execFileSync("./node_modules/.bin/tsx", ["e2e/accept.ts", bobLink, mkdtempSync(join(tmpdir(), "bob-"))], { encoding: "utf8" });

  await page.goto("/heir");
  await expect(page.locator("#limits")).toContainText("Not a legal will");
  await expect(page.locator("#labels")).toContainText("MOCK");
  await page.fill("#pass", PASS);
  await page.click("#unlock-btn");

  // accept: no wallet, no XLM
  await page.fill("#link", aliceLink);
  await page.click("#accept-btn");
  await expect(page.locator("#accept-out")).toContainText("2 commitment(s) sent");
  await expect(page.locator("#backup")).toBeVisible();

  // backup: show the words, then prove you wrote them down
  await expect(page.locator("#backup-state")).toHaveText("Backup not confirmed yet.");
  await page.click("#show-words-btn");
  await expect(page.locator("#words-out")).not.toHaveText("");
  const words = (await page.locator("#words-out").innerText()).split(" ");
  expect(words.length).toBe(24);
  await page.click("#challenge-btn");
  const wrong = page.locator(".challenge-word");
  await wrong.first().fill("not-a-word");
  for (const i of await wrong.all()) if (!(await i.inputValue())) await i.fill("nope");
  await page.click("#challenge-submit");
  await expect(page.locator("#challenge-msg")).toContainText("do not match");
  await page.click("#challenge-btn");
  await expect(page.locator(".challenge-word").first()).toHaveValue(""); // a fresh challenge replaced the old inputs
  for (const i of await page.locator(".challenge-word").all()) await i.fill(words[Number(await i.getAttribute("data-pos")) - 1]);
  await page.click("#challenge-submit");
  await expect(page.locator("#backup-state")).toHaveText("Backup confirmed.");

  // owner creates shards and funds them; the heir page lists only alice's two
  await o.cmd("invite", "collect", "--yes");
  await o.cmd("fund", "--yes");
  await page.click("#find-btn");
  await expect(page.locator("#shard-rows tr")).toHaveCount(2);
  await expect(page.locator("#shard-rows")).toContainText("waiting");
  await expect(page.locator("body")).not.toContainText("bob");

  // demo timers: the fake clock jumps past the waiting period
  await o.post("/api/mock/advance", { seconds: 75 });
  await expect(page.locator("#shard-rows tr").first()).toContainText("claimable", { timeout: 10_000 });
  await page.locator("#shard-rows tr").first().getByRole("button", { name: "Open claim" }).click();
  await expect(page.locator("#claim-out")).toContainText("claim opened");
  await expect(page.locator("#shard-rows tr").first()).toContainText("claim open");
  await expect(page.locator("#shard-rows tr").first()).toContainText("owner can still cancel");

  await o.post("/api/mock/advance", { seconds: 45 });
  await page.locator("#shard-rows tr").first().getByRole("button", { name: "Finish claim" }).click({ timeout: 15_000 });
  await expect(page.locator("#claim-out")).toContainText("moved to your key");
  await expect(page.locator("#shard-rows tr").first()).toContainText("you control this shard", { timeout: 10_000 });
  await expect(page.locator("#shard-rows tr").first()).toContainText("1.0000000 XLM");

  // spend half of it
  await expect(page.locator("#use")).toBeVisible();
  await page.fill("#to", "GBRPYHIL2CI3FNQ4BXLFMNDLFJUNPU2HY3ZMFSHONUCEOASW7QC7OX2H");
  await page.fill("#amount", "0.5");
  await page.click("#spend-btn");
  await expect(page.locator("#use-out")).toContainText("spent from");
  await expect(page.locator("#shard-rows tr").first()).toContainText("0.5000000 XLM", { timeout: 10_000 });
});
