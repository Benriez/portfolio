import { test, expect } from "@playwright/test";
import {
  chooseLanguage,
  DIALOG_TITLES_DE,
  expectNoHorizontalOverflow,
  openHome,
  PROJECTS_DE,
  PROJECTS_EN,
} from "./support/page";

/**
 * The released portfolio (src/release/portfolio.html): content, language,
 * project dialogs, navigation and contact, in every configured viewport.
 */

test.describe("Portfolio", () => {
  test("loads in German, self-contained and without errors", async ({ page, baseURL }) => {
    const problems: string[] = [];
    const foreign: string[] = [];
    page.on("pageerror", (error) => problems.push(`pageerror: ${error.message}`));
    page.on("console", (message) => {
      if (message.type() === "error") problems.push(`console: ${message.text()}`);
    });
    const origin = new URL(baseURL ?? "http://127.0.0.1:4321/").origin;
    page.on("request", (request) => {
      const url = request.url();
      if (!url.startsWith(origin) && !url.startsWith("data:") && !url.startsWith("blob:")) {
        foreign.push(url);
      }
    });

    await openHome(page);

    await expect(page.locator("html")).toHaveAttribute("lang", "de");
    await expect(page).toHaveTitle(/Benjamin Riezler/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Benjamin");
    await expect(page.locator('header .tools .language-choice[data-lang="de"]')).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    // Fonts, graphics and styles are embedded: no stylesheet or script is fetched.
    expect(await page.locator('link[rel="stylesheet"]').count()).toBe(0);
    expect(await page.locator("script[src]").count()).toBe(0);
    await page.waitForLoadState("networkidle");
    expect(foreign, "the page must not load anything from other hosts").toEqual([]);
    expect(problems).toEqual([]);
  });

  test("sends no statistics request from a local or automated page", async ({ page }) => {
    // The released page counts visits with a one-pixel beacon, but only on the
    // real site. Local and automated runs must never reach the statistics host.
    const requests: string[] = [];
    page.on("request", (request) => requests.push(request.url()));

    await openHome(page);
    await page.waitForTimeout(1000);
    expect(
      requests.filter((url) => url.includes("riezler-digital.de")),
      "the statistics beacon must not fire from a local or automated page",
    ).toEqual([]);
  });

  test("shows five projects, the technology ribbon and the contact address", async ({ page }) => {
    await openHome(page);
    const titles = page.locator("#work .card h3 button.open");
    await expect(titles).toHaveCount(5);
    for (const [index, name] of PROJECTS_DE.entries()) {
      await expect(titles.nth(index)).toContainText(name);
    }
    await expect(page.locator(".ribbon .tech", { hasText: "Flutter" })).toBeVisible();
    const mail = page.locator('.mail a[href="mailto:info@riezler-digital.de"]');
    await expect(mail).toHaveText("info@riezler-digital.de");
  });

  test("publishes no private or retired names", async ({ page }) => {
    await openHome(page);
    const html = await page.content();
    expect(html).not.toMatch(/\bBODI\b/i);
    expect(html).not.toMatch(/\/Users\/|\.ts\.net|tailnet/i);
    expect(html).not.toMatch(/\b100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.\d{1,3}\.\d{1,3}\b/);
    expect(html).not.toMatch(/\b192\.168\.\d{1,3}\.\d{1,3}\b/);
    expect(html).not.toMatch(/gmail\.com/i);
  });

  test("copies the e-mail address", async ({ page, context, browserName }) => {
    test.skip(browserName !== "chromium", "clipboard permissions are Chromium-only here");
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await openHome(page);
    await page.locator("#copy").click();
    await expect(page.locator("#feedback")).toHaveText("Adresse kopiert");
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      "info@riezler-digital.de",
    );
  });

  test("switches between German and English and remembers the choice", async ({ page }) => {
    await openHome(page);
    await chooseLanguage(page, "en");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.locator("#work h2")).toContainText("Selected projects");
    const titles = page.locator("#work .card h3 button.open");
    for (const [index, name] of PROJECTS_EN.entries()) {
      await expect(titles.nth(index)).toContainText(name);
    }
    await expect(page.locator("#menu")).toHaveAttribute("aria-label", "Menu");

    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("lang", "en");

    await chooseLanguage(page, "de");
    await expect(page.locator("html")).toHaveAttribute("lang", "de");
    await expect(page.locator("#work h2")).toContainText("Ausgewählte Projekte");
  });

  test("opens every project, steps through them and closes with Escape", async ({ page }) => {
    await openHome(page);
    const dialog = page.locator("dialog#case");
    await page.locator("#work .card button.open").first().click();
    await expect(dialog).toBeVisible();
    await expect(dialog.locator(".dismiss")).toBeFocused();
    for (const [index, name] of DIALOG_TITLES_DE.entries()) {
      await expect(dialog.locator("#num")).toContainText(`0${index + 1} — 05`);
      await expect(dialog.locator("#caseTitle")).toContainText(name);
      await expectNoHorizontalOverflow(page);
      await dialog.locator("#next").click();
    }
    await expect(dialog.locator("#num")).toContainText("01 — 05");
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
  });

  test("translates an open project", async ({ page }) => {
    await openHome(page);
    const dialog = page.locator("dialog#case");
    await page.locator("#work .card button.open").first().click();
    await expect(dialog.locator("#caseTitle")).toContainText(
      "Mein KI-Betriebssystem für Riezler Digital",
    );
    await dialog.locator('.language-choice[data-lang="en"]').click();
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(dialog.locator("#caseTitle")).toContainText(
      "My AI operating system for Riezler Digital",
    );
    await expect(dialog.locator("#next")).toContainText("Next project");
    await dialog.locator(".dismiss").click();
    await expect(dialog).toBeHidden();
    await expect(page.locator("#work h2")).toContainText("Selected projects");
  });

  test("describes the AI platform as released", async ({ page }) => {
    await openHome(page);
    await page.locator("#work .card button.open").first().click();
    const inside = page.locator("dialog#case #inside");
    await expect(inside).toContainText("03");
    await expect(inside).toContainText("Qualitätsmessung");
    await expect(inside).toContainText("Tokenverbrauch von Planer und Umsetzer");
    await expect(inside).toContainText("sobald ich den neuen Agenten installiert habe");
    await expect(inside).toContainText(/North Star und Horizonte\s*In Einführung/);
    await expect(inside).toContainText(/Faktura\s*In Entwicklung/);
    await expect(inside).toContainText("Telegram");
    await expect(inside).toContainText("App-Starter");
  });

  test("switches the project gallery between tiles and list", async ({ page }) => {
    await openHome(page);
    const list = page.locator("#project-list");
    await page.locator("#rows").click();
    await expect(list).toHaveClass(/\brows\b/);
    await expect(page.locator("#rows")).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("#tiles")).toHaveAttribute("aria-pressed", "false");
    await expectNoHorizontalOverflow(page);
    await page.locator("#tiles").click();
    await expect(list).not.toHaveClass(/\brows\b/);
    await expect(page.locator("#tiles")).toHaveAttribute("aria-pressed", "true");
  });

  test("opens a project from the keyboard", async ({ page }) => {
    await openHome(page);
    await page.keyboard.press("Tab");
    await expect(page.locator("a.skip")).toBeFocused();
    const opener = page.locator("#work .card button.open").nth(2);
    await opener.focus();
    await page.keyboard.press("Enter");
    const dialog = page.locator("dialog#case");
    await expect(dialog).toBeVisible();
    await expect(dialog.locator("#caseTitle")).toContainText("UScreen");
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
  });

  test("opens and closes the menu on small screens", async ({ page }) => {
    await openHome(page);
    const menu = page.locator("#menu");
    test.skip(!(await menu.isVisible()), "the menu button only exists on small screens");
    await menu.click();
    await expect(menu).toHaveAttribute("aria-expanded", "true");
    await expect(page.locator("#nav")).toHaveClass(/visible/);
    await expect(page.locator("#nav a").first()).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(menu).toHaveAttribute("aria-expanded", "false");
    await expect(menu).toBeFocused();
  });

  test("never scrolls sideways", async ({ page }) => {
    await openHome(page);
    await expectNoHorizontalOverflow(page);
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await expectNoHorizontalOverflow(page);
  });
});
