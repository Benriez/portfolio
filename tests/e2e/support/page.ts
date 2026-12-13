import { expect, type Page } from "@playwright/test";

/** Opens the home page in a fresh state and waits until its script has run. */
export async function openHome(page: Page, query = ""): Promise<void> {
  await page.goto(`./${query}`);
  await expect(page.locator("#work .card")).toHaveCount(5);
  // The language switch is wired by the page script; once a choice is
  // pressed, every handler on the page is in place.
  await expect(page.locator('header .language-choice[aria-pressed="true"]')).toHaveCount(1);
}

/** Fails if the document is wider than the viewport (horizontal scrolling). */
export async function expectNoHorizontalOverflow(page: Page): Promise<void> {
  const overflow = await page.evaluate(() => {
    const root = document.documentElement;
    return { scroll: root.scrollWidth, client: root.clientWidth };
  });
  expect(overflow.scroll, "page must not scroll sideways").toBeLessThanOrEqual(overflow.client);
}

export const PROJECTS_DE = [
  "KI-Plattform",
  "Shopping-Pong",
  "UScreen",
  "Fahrschule360",
  "Web-Migration",
] as const;

/** Headings of the project dialogs, in card order. */
export const DIALOG_TITLES_DE = [
  "Mein KI-Betriebssystem für Riezler Digital",
  "Shopping-Pong",
  "UScreen",
  "Fahrschule360",
  "Web-Migration",
] as const;

export const PROJECTS_EN = [
  "AI platform",
  "Shopping-Pong",
  "UScreen",
  "Fahrschule360",
  "Web migration",
] as const;
