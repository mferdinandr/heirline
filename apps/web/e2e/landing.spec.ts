import { expect, test } from "@playwright/test";

test("landing explains the idea, the timeline works and the app links resolve", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("h1")).toContainText("Leave a light on");
  await expect(page.locator("#labels")).toContainText("MOCK");
  await expect(page.locator("body")).toContainText("Live on Stellar testnet");
  await expect(page.locator("body")).toContainText("Coming next");

  // the lantern button resets the sample clock
  await expect(page.locator("#since")).toContainText("9 days ago");
  await page.click("#still");
  await expect(page.locator("#since")).toContainText("just now");

  // the sample timeline walks through quiet, claim open, control moved
  const days = page.locator("#days");
  await expect(page.locator("#stage-title")).toHaveText("You just checked in");
  await days.fill("30");
  await expect(page.locator("#stage-title")).toHaveText("You are quiet, nothing can happen yet");
  await days.fill("65");
  await expect(page.locator("#stage-title")).toHaveText("A claim is open");
  await expect(page.locator("#cancel")).toBeVisible();
  await page.click("#cancel");
  await expect(page.locator("#day")).toHaveText("0");
  await days.fill("80");
  await expect(page.locator("#stage-title")).toHaveText("Control moved to your heir");
  await expect(page.locator("#cancel")).toBeHidden();

  // the three roles lead to working pages, and app pages have a Connect wallet button, the landing page does not
  await expect(page.getByRole("button", { name: "Connect wallet" })).toHaveCount(0);
  for (const [href, text] of [["/app", "Leave your crypto to the people you trust"], ["/heir", "Someone has left something for you"], ["/notary", "Check that a plan is real"]]) {
    await page.goto(href);
    await expect(page.locator("h1"), href).toContainText(text);
    await expect(page.getByRole("button", { name: "Connect wallet" }).first(), href).toBeVisible();
  }
  expect((await page.request.get("/logo.svg")).status()).toBe(200);
  expect((await page.request.get("/favicon.svg")).headers()["content-type"]).toContain("image/svg+xml");
  expect((await page.request.get("/../../etc/passwd")).status()).not.toBe(500);
});

test("landing has no horizontal scroll on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto("/");
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
});
