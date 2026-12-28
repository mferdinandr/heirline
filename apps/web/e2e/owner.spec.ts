import { execFileSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "@playwright/test";

const status = async (page: import("@playwright/test").Page) =>
  page.evaluate(async () => {
    const r = await fetch("/api/status", { headers: { "x-heirline-token": document.body.dataset.token! } });
    return r.json();
  });

test("owner can plan, invite, fund and check in, with honest labels", async ({ page }) => {
  await page.goto("/app");
  await expect(page.locator("#wallet-state")).toContainText("Not configured (belum selesai)");
  // limits and mode labels are always visible
  await expect(page.locator("#limits")).toContainText("unaudited");
  await expect(page.locator("#labels")).toContainText("MOCK");

  await page.fill("#pass", "owner test passphrase");
  await page.click("#init-btn");
  await expect(page.locator("#wizard")).toBeVisible();

  // wizard: nothing is saved or sent without an explicit confirmation
  await page.fill("#total", "3");
  await page.fill("#heirs", "alice:100");
  await page.fill("#denoms", "1");
  await page.check("#demo");
  await expect(page.locator("#labels")).toContainText("DEMO");
  await expect(page.locator("#save-btn")).toBeDisabled();
  await page.click("#preview-btn");
  await expect(page.locator("#preview-out")).toContainText("3 shard(s)");
  await expect(page.locator("#preview-out")).toContainText("Privacy score");
  await expect(page.locator("#preview-out")).toContainText("Not confirmed");
  await expect(page.locator("#save-btn")).toBeDisabled();
  expect((await status(page)).plan).toBeNull();
  expect((await status(page)).mockStats.txs).toBe(0);
  await page.check("#confirm-plan");
  await expect(page.locator("#save-btn")).toBeEnabled();
  await page.click("#save-btn");
  await expect(page.locator("#preview-out")).toContainText("Plan saved");
  expect((await status(page)).mockStats.txs).toBe(0); // saving a plan sends no transaction

  // invite: the heir accepts on their own device (a separate home)
  await page.click("text=Create invite link for alice");
  await expect(page.locator("#invite-out")).toContainText("single use");
  const link = (await page.locator("#invite-out").innerText()).split("\n").find((l) => l.length > 100 && !l.includes(" "))!;
  const out = execFileSync("./node_modules/.bin/tsx", ["e2e/accept.ts", link, mkdtempSync(join(tmpdir(), "heir-"))], { encoding: "utf8" });
  expect(out).toContain("accepted");

  // creating shards needs its own confirmation
  await expect(page.locator("#collect-btn")).toBeDisabled();
  await page.check("#confirm-collect");
  await page.click("#collect-btn");
  await expect(page.locator("#collect-out")).toContainText("created at");
  await expect(page.locator("#fund-rows tr")).toHaveCount(3);

  // funding shows progress per shard and the pool balance left
  await expect(page.locator("#fund-btn")).toBeDisabled();
  await page.check("#confirm-fund");
  await page.click("#fund-btn");
  await expect(page.locator("#fund-rows tr", { hasText: "pending" }).first()).toBeVisible({ timeout: 10_000 });
  await expect(page.locator("#fund-rows tr", { hasText: "funded" })).toHaveCount(3, { timeout: 60_000 });
  await expect(page.locator("#pool-left")).toContainText("Pool balance left");
  await expect(page.locator("#labels")).toContainText("MOCK pool");

  // one click checks in every shard
  const before = await status(page);
  const lastSeenBefore = Object.values(before.shards as Record<string, { lastSeen: number }>).map((s) => s.lastSeen);
  await expect(page.locator("#due")).toContainText("Next check-in due");
  await page.click("#checkin-btn");
  await expect(page.locator("#checkin-out")).toContainText("checked in");
  const after = await status(page);
  const lastSeenAfter = Object.values(after.shards as Record<string, { lastSeen: number }>).map((s) => s.lastSeen);
  expect(lastSeenAfter.length).toBe(3);
  expect(lastSeenAfter.every((t, i) => t > lastSeenBefore[i])).toBe(true);
  await expect(page.locator("#dash-rows tr")).toHaveCount(3);

  // recovery words stay hidden until asked for
  await expect(page.locator("#backup-out")).toHaveText("");
  await page.click("#backup-btn");
  await expect(page.locator("#backup-out")).not.toHaveText("");
  expect((await page.locator("#backup-out").innerText()).split(" ").length).toBe(24);
});
