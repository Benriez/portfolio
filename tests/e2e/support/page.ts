import { expect, type Page } from "@playwright/test";

/** Opens the home page in a fresh state and waits until its script has run. */
export async function openHome(page: Page, query = ""): Promise<void> {
  await page.goto(`./${query}`);
  await expect(page.locator("#work .card")).toHaveCount(5);
  // The language switch is wired by the page script; once a choice is
  // pressed, every handler on the page is in place.
  await expect(page.locator('header .tools .language-choice[aria-pressed="true"]')).toHaveCount(1);
}

/**
 * Picks a language in the header. On small screens the switch lives inside the
 * menu, so the menu is opened first.
 */
export async function chooseLanguage(page: Page, lang: "de" | "en"): Promise<void> {
  const inBar = page.locator(`header .tools .language-choice[data-lang="${lang}"]`);
  if (await inBar.isVisible()) {
    await inBar.click();
    return;
  }
  await page.locator("#menu").click();
  await page.locator(`#nav .language-choice[data-lang="${lang}"]`).click();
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

/** The address of each project page, in gallery order (#projekt/<name>). */
export const PROJECT_ROUTES = [
  "ki-plattform",
  "shopping-pong",
  "uscreen",
  "fahrschule360",
  "web-migration",
] as const;

export const PROJECTS_EN = [
  "AI platform",
  "Shopping-Pong",
  "UScreen",
  "Fahrschule360",
  "Web migration",
] as const;
