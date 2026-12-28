import { expect, test } from "@playwright/test";

test("landing explains the idea, the timeline works and the app links resolve", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("h1")).toContainText("Leave a light on");
  await expect(page.locator("#labels")).toContainText("MOCK");
  await expect(page.locator("body")).toContainText("unaudited");
  await expect(page.locator("body")).toContainText("Not done yet");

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

  // the three roles lead to working pages
  for (const [href, text] of [["/app", "Open your account"], ["/heir", "Someone has left something for you"], ["/notary", "Check that a plan is real"]]) {
    const r = await page.request.get(href);
    expect(r.status(), href).toBe(200);
    expect(await r.text()).toContain(text);
  }
  expect((await page.request.get("/logo.svg")).status()).toBe(200);
  expect((await page.request.get("/favicon.svg")).headers()["content-type"]).toContain("image/svg+xml");
});

test("landing has no horizontal scroll on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto("/");
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
});
