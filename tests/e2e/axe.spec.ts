import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { openHome } from "./support/page";

/**
 * Accessibility gate: the full axe-core rule set (WCAG 2.2 including colour
 * contrast and target size) on the page, at its end, in English and with a
 * project dialog open.
 */

async function expectNoViolations(page: Page, where: string): Promise<void> {
  const result = await new AxeBuilder({ page }).analyze();
  expect(
    result.violations,
    `axe violations (${where}): ${JSON.stringify(result.violations, null, 2)}`,
  ).toEqual([]);
}

test("axe: page in German, top and end", async ({ page }) => {
  await openHome(page);
  await page.waitForTimeout(800);
  await expectNoViolations(page, "top");
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(800);
  await expectNoViolations(page, "end");
});

test("axe: page in English", async ({ page }) => {
  await openHome(page);
  await page.locator('header .language-choice[data-lang="en"]').click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await page.waitForTimeout(800);
  await expectNoViolations(page, "english");
});

test("axe: open project dialog", async ({ page }) => {
  await openHome(page);
  await page.locator("#work .card button.open").first().click();
  await expect(page.locator("dialog#case")).toBeVisible();
  await page.waitForTimeout(800);
  await expectNoViolations(page, "dialog");
});
