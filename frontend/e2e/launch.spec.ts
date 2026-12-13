import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";

async function signIn(page: Page) {
  const email = `browser-${randomUUID()}@example.com`;
  const password = "Test-account-password-457";
  const registration = await page.request.post("http://127.0.0.1:8101/api/v1/auth/register", {
    data: { email, password },
  });
  expect(registration.status()).toBe(201);

  await page.goto("/");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.locator('input[type="email"]').fill(email);
  await page.locator('input[type="password"]').fill(password);
  await page.getByRole("dialog").getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("button", { name: "Sign out", exact: true })).toBeVisible();
  const closeSetup = page.getByRole("button", { name: "Close taste setup" });
  await closeSetup.click();
}

test("the mobile launch connection works without the API", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route("**/api/v1/**", (route) => route.abort());
  await page.goto("/");
  await page.getByRole("button", { name: /Verified adaptation Stories of Your Life/ }).click();
  await expect(page.getByRole("dialog")).toContainText("Ted Chiang");
  await expect(page).toHaveURL(/#arrival-adaptation$/);
  await page.goBack();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.goto("/#arrival-adaptation");
  await expect(page.getByRole("dialog")).toBeVisible();
});

test("the Discover hero rotates until paused", async ({ page }) => {
  await page.clock.install();
  await page.route("**/api/v1/**", (route) => route.abort());
  await page.goto("/");
  const title = page.locator("#discover-title");
  await expect(title).toHaveText("Arrival");
  await page.clock.runFor(6000);
  await expect(title).toHaveText("Dune");
  await page.getByRole("button", { name: "Pause rotation" }).click();
  await page.clock.runFor(6000);
  await expect(title).toHaveText("Dune");
  await page.getByRole("button", { name: "Resume rotation" }).click();
  await page.clock.runFor(6000);
  await expect(title).toHaveText("Interstellar");
  await page.clock.runFor(6000);
  await expect(title).not.toHaveText(/^(Arrival|Dune|Interstellar)$/);
  await page.getByRole("button", { name: "Previous featured title" }).click();
  await expect(title).toHaveText("Interstellar");
  await page.getByRole("button", { name: "Next featured title" }).click();
  await expect(title).not.toHaveText(/^(Arrival|Dune|Interstellar)$/);
  await expect(page.locator(".discover-connections .discover-relationship").nth(1)).toBeVisible();
});

test("guest search reaches a connection and Back returns to the same result", async ({ page }) => {
  await page.goto("/");
  const search = page.getByRole("textbox", { name: "Search media" });
  await search.fill("Interstellar");
  await page.getByRole("option", { name: /Interstellar/ }).click();
  await expect(page.locator("#discover-title")).toHaveText("Interstellar");
  await expect(page).toHaveURL(/q=Interstellar/);
  await page.getByRole("button", { name: "Explore connections", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.locator("#discover-title")).toHaveText("Interstellar");
  await expect(search).toHaveValue("Interstellar");
});

test("a signed-in save survives refresh and appears in the Library", async ({ page }) => {
  await signIn(page);
  await page.getByRole("button", { name: "Add to Library", exact: true }).click();
  await expect(page.getByRole("button", { name: "Saved to Library", exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: "Saved to Library", exact: true })).toBeVisible();
  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: /^Library/ }).click();
  await expect(page.locator("#discovery").getByRole("heading", { name: "Arrival", exact: true })).toBeVisible();
  const entry = page.getByRole("button", { name: "Edit Library entry for Arrival" });
  await entry.click();
  const editor = page.getByRole("dialog", { name: "Arrival" });
  await editor.getByRole("button", { name: "Rate Arrival 4 out of 5" }).click();
  await expect(editor.getByRole("button", { name: "Clear Arrival 4 out of 5" })).toBeVisible();
  await editor.getByRole("button", { name: "Close Library editor" }).click();
  await expect(entry).toContainText("4/5");
});

test("a shared account collection can be revoked", async ({ page, context, browser }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await signIn(page);
  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: "Collections", exact: true }).click();
  await page.getByRole("textbox", { name: "Collection name" }).fill("Launch reading list");
  await page.getByRole("button", { name: /Create shelf/ }).click();
  await expect(page.getByRole("heading", { name: "Launch reading list" })).toBeVisible();
  await page.getByRole("button", { name: /^Share/ }).click();
  await expect(page.getByRole("status")).toContainText("Public collection link copied");
  const shareUrl = await page.evaluate(() => navigator.clipboard.readText());

  const guest = await browser.newContext();
  try {
    const share = await guest.newPage();
    await share.goto(shareUrl);
    await expect(share.getByRole("heading", { name: "Launch reading list" })).toBeVisible();
    await page.getByRole("button", { name: "Make private" }).click();
    await expect(page.getByRole("status")).toContainText("share link is now disabled");
    await share.reload();
    await expect(share.getByRole("status")).toContainText("unavailable or has been made private");
  } finally {
    await guest.close();
  }
});
