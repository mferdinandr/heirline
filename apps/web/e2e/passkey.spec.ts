import { expect, test, type Page } from "@playwright/test";

const PASS = "passkey test passphrase";

async function virtualAuthenticator(page: Page, hasPrf: boolean) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("WebAuthn.enable");
  await cdp.send("WebAuthn.addVirtualAuthenticator", {
    options: { protocol: "ctap2", transport: "internal", hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true, hasPrf },
  });
}

async function createKey(page: Page) {
  await page.fill("#pass", PASS);
  await expect(page.locator("#init-btn:visible, #unlock-btn:visible").first()).toBeVisible();
  if (await page.locator("#init-btn").isVisible()) await page.click("#init-btn"); // the first test in a run creates the key
  await expect(page.locator("#unlock-btn")).toBeVisible({ timeout: 20_000 });
}

test.setTimeout(45_000);

test("no passkey option is shown when PRF is unavailable", async ({ page }) => {
  await page.addInitScript(() => { (PublicKeyCredential as any).getClientCapabilities = async () => ({}); });
  await page.goto("/app");
  await expect(page.locator("#unlock")).toBeVisible();
  await page.waitForTimeout(500); // give feature detection time to (not) show anything
  await expect(page.locator("#passkey")).toBeHidden();
});

test("passkey unlocks the key store and the passphrase path still works", async ({ page, request, baseURL }) => {
  await virtualAuthenticator(page, true);
  await page.goto("/app");
  await expect(page.locator("#passkey")).toBeVisible();
  await expect(page.locator("#passkey")).toContainText("experimental");

  // create the owner key with the passphrase, then enable the passkey
  await createKey(page);
  await page.click("#unlock-btn");
  await expect(page.locator("#unlock-msg")).toHaveText("Unlocked.");
  await page.click("#passkey-enable-btn");
  await expect(page.locator("#passkey-msg")).toContainText("Passkey enabled");
  await expect(page.locator("#passkey-unlock-btn")).toBeVisible();

  // a fresh page load (the companion restarts nothing, so lock it by loading the status): unlock via passkey with an empty field
  await page.reload();
  await expect(page.locator("#pass")).toHaveValue("");
  await page.click("#passkey-unlock-btn");
  await expect(page.locator("#passkey-msg")).toContainText("Unlocked with passkey");
  await expect(page.locator("#unlock-msg")).toHaveText("Unlocked.");
  // the stored copy is wrapped: the passphrase never appears in browser storage
  const stored = await page.evaluate(() => localStorage.getItem("heirline-passkey-owner"));
  expect(stored).not.toContain(PASS);

  // disable: passkey buttons go, passphrase unlock still works
  await page.click("#passkey-disable-btn");
  await expect(page.locator("#passkey-unlock-btn")).toBeHidden();
  await page.reload();
  await page.fill("#pass", PASS);
  await page.click("#unlock-btn");
  await expect(page.locator("#unlock-msg")).toHaveText("Unlocked.");
  const status = await (await request.get(baseURL! + "/api/status", { headers: { "x-heirline-token": await page.evaluate(() => document.body.dataset.token!) } })).json();
  expect(status.unlocked).toBe(true);
});

test("a failed passkey falls back to the passphrase", async ({ page }) => {
  await virtualAuthenticator(page, true);
  await page.goto("/app");
  await createKey(page);
  await page.fill("#pass", PASS);
  await page.click("#passkey-enable-btn");
  await expect(page.locator("#passkey-msg")).toContainText("Passkey enabled");
  await page.evaluate(() => { const k = "heirline-passkey-owner"; const v = JSON.parse(localStorage.getItem(k)!); v.ct = v.ct.slice(0, -8) + "AAAAAAAA"; localStorage.setItem(k, JSON.stringify(v)); });
  await page.click("#passkey-unlock-btn");
  await expect(page.locator("#passkey-msg")).toContainText("Use your passphrase");
  await page.click("#unlock-btn");
  await expect(page.locator("#unlock-msg")).toHaveText("Unlocked.");
});
