import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { test, expect } from "@playwright/test";

/**
 * Production smoke (GitHub Pages)
 *
 * Checks the live site at `PLAYWRIGHT_PRODUCTION_URL`: it answers 200,
 * serves exactly the released page from `src/release/portfolio.html`
 * (byte for byte) and that page works in a real browser. Skipped unless
 * the variable is set; `scripts/publish-pages.sh` runs it after every
 * publish.
 */

const PRODUCTION_URL = process.env.PLAYWRIGHT_PRODUCTION_URL ?? "";
const RELEASE = new URL("../../src/release/portfolio.html", import.meta.url);

function sha256(data: Buffer | string): string {
  return createHash("sha256").update(data).digest("hex");
}

test.describe("Production smoke — GitHub Pages", () => {
  test.skip(!PRODUCTION_URL, "set PLAYWRIGHT_PRODUCTION_URL to run production smoke");

  test("serves the released portfolio byte for byte", async ({ request }) => {
    const response = await request.get(PRODUCTION_URL, {
      headers: { "Cache-Control": "no-cache" },
    });
    expect(response.status(), `expected 200 from ${PRODUCTION_URL}`).toBe(200);
    expect(response.headers()["content-type"]).toContain("text/html");
    expect(sha256(await response.body())).toBe(sha256(readFileSync(RELEASE)));
  });

  test("works in the browser", async ({ page }) => {
    const problems: string[] = [];
    page.on("pageerror", (error) => problems.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error") problems.push(message.text());
    });
    const response = await page.goto(PRODUCTION_URL);
    expect(response?.status()).toBe(200);
    await expect(page).toHaveTitle(/Benjamin Riezler/);
    await expect(page.locator("html")).toHaveAttribute("lang", "de");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Benjamin");
    await expect(page.locator("#work .card")).toHaveCount(5);
    await expect(page.locator("#sculpture")).toBeVisible();
    await expect(page.locator('.mail a[href="mailto:info@riezler-digital.de"]')).toBeVisible();

    // Styles are embedded; README content must never be what Pages serves.
    expect(await page.locator("style").count()).toBeGreaterThan(0);
    const body = await page.locator("body").innerText();
    for (const marker of ["Architecture summary", "Local setup", "## Commands"]) {
      expect(body, `production served README content (${marker})`).not.toContain(marker);
    }

    await page.locator("#work .card a.open").first().click();
    await expect(page.locator("main#case")).toBeVisible();
    await page.locator("main#case a.return").click();
    await expect(page.locator("main#case")).toBeHidden();
    expect(problems).toEqual([]);
  });
});
