// PRODUCT.md §7: program -> registration -> card -> manual code -> stamps -> reward -> new cycle
// -> second business sees nothing. Plus: employee suspension takes effect immediately.
import { expect, test, type Browser, type Page } from "@playwright/test";

const PASSWORD = "demo-passwort-123";

async function login(page: Page, email: string, password = PASSWORD) {
  await page.goto("/login");
  await page.getByLabel("E-Mail").fill(email);
  await page.getByLabel("Passwort").fill(password);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await page.waitForURL(/\/app\/[0-9a-f-]{36}\/scan$/);
}

async function newCustomerCard(browser: Browser, slug: string) {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await page.goto(`/r/${slug}`);
  await expect(page.getByRole("heading", { name: "Deine digitale Stempelkarte" })).toBeVisible();
  await page.getByRole("button", { name: "Stempelkarte erstellen" }).click();
  await page.waitForURL(/\/k#[A-Za-z0-9_-]{43}$/);
  const code = (await page.getByTestId("manual-code").textContent())!.trim();
  expect(code).toMatch(/^[2-9A-HJKMNP-Z]{4}-[2-9A-HJKMNP-Z]{4}$/);
  return { page, ctx, code };
}

async function enterCode(page: Page, code: string) {
  await page.getByLabel("Code manuell eingeben").fill(code);
  await page.getByRole("button", { name: "Suchen" }).click();
}

test("@customer registration creates a browser card without personal data", async ({ page }) => {
  await page.goto("/r/cafe-demo");
  await expect(page.getByText("Wir fragen weder Namen noch E-Mail")).toBeVisible();
  await expect(page.locator("input")).toHaveCount(0);
  await page.getByRole("button", { name: "Stempelkarte erstellen" }).click();
  await page.waitForURL(/\/k#/);
  await expect(page.getByRole("img", { name: "QR-Code deiner Stempelkarte" })).toBeVisible();
  await expect(page.getByText(/0 von \d+ Stempeln/)).toBeVisible();
  // Reopening /k without the fragment finds the card stored on this device.
  await page.goto("/k");
  await page.waitForURL(/\/k#/);
  await expect(page.getByTestId("manual-code")).toBeVisible();
  // Visiting the registration page again offers the existing card first.
  await page.goto("/r/cafe-demo");
  await expect(page.getByRole("link", { name: "Meine Karte öffnen" })).toBeVisible();
});

test("@customer invalid card link shows a clear error", async ({ page }) => {
  await page.goto("/k#AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA");
  await expect(page.getByRole("heading", { name: "Keine Karte gefunden" })).toBeVisible();
});

test("full stamp and reward cycle with tenant isolation", async ({ browser, page }) => {
  // Owner A sets the program to 3 stamps.
  await login(page, "inhaber@cafe-demo.test");
  await page.getByRole("link", { name: "Karte & Programm" }).click();
  await page.getByLabel("Stempel bis zur Prämie (2–50)").fill("3");
  await page.getByLabel("Prämie", { exact: true }).fill("Gratis-Kaffee");
  await page.getByLabel("Höchstens Stempel pro Vorgang (1–5)").fill("3");
  await page.getByLabel(/pro Karte und Tag/).fill("10");
  await page.getByRole("button", { name: "Programm speichern" }).click();
  await expect(page.getByText(/Gespeichert \(Regelversion \d+\)/)).toBeVisible();

  // Customer registers.
  const customer = await newCustomerCard(browser, "cafe-demo");
  await expect(customer.page.getByText("0 von 3 Stempeln")).toBeVisible();

  // Employee A finds the card by manual code and stamps.
  const empCtx = await browser.newContext();
  const emp = await empCtx.newPage();
  await login(emp, "team@cafe-demo.test");
  await enterCode(emp, customer.code.toLowerCase());
  await expect(emp.getByTestId("stamp-count")).toContainText("0");
  await emp.getByRole("button", { name: "+1 Stempel" }).click();
  await expect(emp.getByText("1 Stempel gebucht.")).toBeVisible();
  await expect(emp.getByTestId("stamp-count")).toContainText("1");

  // The customer's browser card updates by polling (<= 5 s).
  await expect(customer.page.getByText("1 von 3 Stempeln")).toBeVisible({ timeout: 8_000 });

  // +2 in one action, then the reward becomes available.
  await emp.getByRole("button", { name: "Mehr" }).click();
  await emp.getByRole("button", { name: "+2 Stempel" }).click();
  await expect(emp.getByTestId("stamp-count")).toContainText("3");
  await expect(customer.page.getByText("Karte voll: Gratis-Kaffee einlösbar!")).toBeVisible({ timeout: 8_000 });

  await emp.getByRole("button", { name: "Prämie einlösen: Gratis-Kaffee" }).click();
  await emp.getByRole("button", { name: "Ja, einlösen" }).click();
  await expect(emp.getByText("Prämie eingelöst: Gratis-Kaffee. Neue Runde gestartet.")).toBeVisible();
  await expect(emp.getByText("Runde 2")).toBeVisible();
  await expect(emp.getByTestId("stamp-count")).toContainText("0");
  await expect(emp.getByRole("button", { name: /Prämie einlösen/ })).toHaveCount(0);
  await expect(customer.page.getByText("0 von 3 Stempeln")).toBeVisible({ timeout: 8_000 });

  // Owner B cannot find business A's card.
  const bCtx = await browser.newContext();
  const ownerB = await bCtx.newPage();
  await login(ownerB, "inhaber@barber-demo.test");
  await enterCode(ownerB, customer.code);
  await expect(ownerB.getByRole("alert").filter({ hasText: "Karte nicht gefunden." })).toBeVisible();

  // Owner B cannot open business A's pages via URL manipulation.
  const aScanUrl = new URL(emp.url()).pathname;
  const res = await ownerB.goto(aScanUrl);
  expect(res?.status()).toBe(404);

  // Owner A sees the activity in the statistics.
  await page.getByRole("link", { name: "Übersicht" }).click();
  await expect(page.getByTestId("stats")).toBeVisible();

  await Promise.all([customer.ctx.close(), empCtx.close(), bCtx.close()]);
});

test("suspending an employee blocks bookings immediately", async ({ browser, page }) => {
  await login(page, "inhaber@cafe-demo.test");
  await page.getByRole("link", { name: "Team" }).click();
  const email = `e2e-${Date.now()}@cafe-demo.test`;
  await page.getByLabel("Name").fill("E2E Aushilfe");
  await page.getByLabel("E-Mail (Login)").fill(email);
  await page.getByRole("button", { name: "Anlegen" }).click();
  const password = (await page.getByTestId("initial-password").textContent())!.trim();

  const customer = await newCustomerCard(browser, "cafe-demo");
  const empCtx = await browser.newContext();
  const emp = await empCtx.newPage();
  await login(emp, email, password);
  await enterCode(emp, customer.code);
  await emp.getByRole("button", { name: "+1 Stempel" }).click();
  await expect(emp.getByText("1 Stempel gebucht.")).toBeVisible();

  const row = page.getByRole("listitem").filter({ hasText: email });
  await row.getByRole("button", { name: "Sperren" }).click();
  await expect(row.getByText("gesperrt")).toBeVisible();

  // Same open session, next booking is rejected.
  await emp.getByRole("button", { name: "+1 Stempel" }).click();
  await expect(emp.getByRole("alert").filter({ hasText: "Keine Berechtigung für dieses Geschäft." })).toBeVisible();

  await row.getByRole("button", { name: "Entfernen" }).click();
  await Promise.all([customer.ctx.close(), empCtx.close()]);
});

test("employee changes the initial password; other sessions are signed out", async ({ browser, page }) => {
  await login(page, "inhaber@cafe-demo.test");
  await page.getByRole("link", { name: "Team" }).click();
  const email = `e2e-pw-${Date.now()}@cafe-demo.test`;
  await page.getByLabel("Name").fill("E2E Passwort");
  await page.getByLabel("E-Mail (Login)").fill(email);
  await page.getByRole("button", { name: "Anlegen" }).click();
  const initial = (await page.getByTestId("initial-password").textContent())!.trim();

  // Two devices of the employee (e.g. one the owner used for set-up).
  const ctxA = await browser.newContext();
  const devA = await ctxA.newPage();
  await login(devA, email, initial);
  const ctxB = await browser.newContext();
  const devB = await ctxB.newPage();
  await login(devB, email, initial);

  await devA.getByRole("link", { name: "Konto" }).click();
  const newPassword = "neues-sicheres-passwort-42";
  await devA.getByLabel("Bisheriges Passwort").fill("falsch-falsch-falsch");
  await devA.getByLabel("Neues Passwort", { exact: true }).fill(newPassword);
  await devA.getByLabel("Neues Passwort wiederholen").fill(newPassword);
  await devA.getByRole("button", { name: "Passwort ändern" }).click();
  await expect(devA.getByRole("alert").filter({ hasText: "Das bisherige Passwort ist falsch." })).toBeVisible();

  await devA.getByLabel("Bisheriges Passwort").fill(initial);
  await devA.getByRole("button", { name: "Passwort ändern" }).click();
  await expect(devA.getByRole("status").filter({ hasText: "Passwort geändert" })).toBeVisible();

  // Device A keeps working, device B was signed out.
  await devA.goto("/app");
  await expect(devA).toHaveURL(/\/app\/[0-9a-f-]{36}\/scan$/);
  await devB.goto("/app");
  await expect(devB).toHaveURL(/\/login$/);

  // The initial password no longer works, the new one does.
  await devB.getByLabel("E-Mail").fill(email);
  await devB.getByLabel("Passwort").fill(initial);
  await devB.getByRole("button", { name: "Anmelden" }).click();
  await expect(devB.getByRole("alert").filter({ hasText: "E-Mail oder Passwort ist falsch." })).toBeVisible();
  await login(devB, email, newPassword);

  const row = page.getByRole("listitem").filter({ hasText: email });
  await row.getByRole("button", { name: "Entfernen" }).click();
  await Promise.all([ctxA.close(), ctxB.close()]);
});

test("pages send security headers", async ({ request }) => {
  const res = await request.get("/r/cafe-demo");
  const h = res.headers();
  expect(h["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(h["content-security-policy"]).toMatch(/script-src 'self' 'nonce-/);
  expect(h["x-frame-options"]).toBe("DENY");
  expect(h["referrer-policy"]).toBe("no-referrer");
  expect(h["x-content-type-options"]).toBe("nosniff");
  expect(h["x-powered-by"]).toBeUndefined();
});

test("public sign-up is disabled", async ({ request }) => {
  const res = await request.post("/api/auth/sign-up/email", {
    data: { email: "angreifer@example.test", password: "1234567890ab", name: "x" },
    headers: { origin: "http://localhost:3000" },
  });
  expect(res.status()).toBe(400);
});
