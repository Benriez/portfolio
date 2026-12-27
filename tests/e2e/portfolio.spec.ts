import { readFileSync } from "node:fs";
import { test, expect, type Page } from "@playwright/test";
import {
  chooseLanguage,
  DIALOG_TITLES_DE,
  expectNoHorizontalOverflow,
  openHome,
  PROJECTS_DE,
  PROJECTS_EN,
  PROJECT_ROUTES,
} from "./support/page";

/**
 * The released portfolio (src/release/portfolio.html): content, language,
 * project pages, navigation and contact, in every configured viewport.
 * A project opens as its own page under #projekt/<name>; "← Projekte" and
 * the browser's back button return to the gallery.
 */

// The visit counter only fires on the public address, so these tests serve the
// released page under that address from the file. Every request is intercepted:
// nothing reaches the real hosts.
const PUBLIC_URL = "https://benriez.github.io/portfolio/";
const BEACON_URL = "https://riezler-digital.de/brand/p/portfolio.gif";
const RELEASE_PAGE = readFileSync(
  new URL("../../src/release/portfolio.html", import.meta.url),
  "utf8",
);
const EMPTY_GIF = Buffer.from("R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7", "base64");

/**
 * Prepares a visitor on the public address and returns the list that collects
 * every call of the counter address. Set this up before the page is opened.
 */
async function prepareVisitor(
  page: Page,
  { doNotTrack, automated }: { doNotTrack: string | null; automated: boolean },
): Promise<string[]> {
  const beacons: string[] = [];
  await page.route("**/*", async (route) => {
    const url = route.request().url();
    if (url === PUBLIC_URL) {
      await route.fulfill({ contentType: "text/html; charset=utf-8", body: RELEASE_PAGE });
    } else if (url.startsWith(`${BEACON_URL}?`)) {
      beacons.push(url);
      await route.fulfill({ contentType: "image/gif", body: EMPTY_GIF });
    } else if (url.startsWith("data:") || url.startsWith("blob:")) {
      await route.continue();
    } else {
      await route.abort();
    }
  });
  await page.addInitScript(
    (visitor) => {
      Object.defineProperty(Navigator.prototype, "doNotTrack", {
        configurable: true,
        get: () => visitor.doNotTrack,
      });
      // An automated browser keeps the real value, which is true.
      if (!visitor.automated) {
        Object.defineProperty(Navigator.prototype, "webdriver", {
          configurable: true,
          get: () => false,
        });
      }
    },
    { doNotTrack, automated },
  );
  return beacons;
}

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

  test.describe("visit counter", () => {
    test.use({ baseURL: PUBLIC_URL });

    test("counts a real visit exactly once", async ({ page }) => {
      const beacons = await prepareVisitor(page, { doNotTrack: null, automated: false });
      await openHome(page);
      await expect.poll(() => beacons.length).toBe(1);

      const story = page.locator("main#case");
      await page.locator('#work .card h3 a.open[href="#projekt/uscreen"]').click();
      await expect(story.locator("#caseTitle")).toContainText("UScreen");
      await page.goBack();
      await expect(story).toBeHidden();
      await chooseLanguage(page, "en");
      await expect(page.locator("html")).toHaveAttribute("lang", "en");

      // Give a wrong second call time to show up.
      await page.waitForTimeout(1000);
      expect(beacons).toHaveLength(1);
    });

    test("does not count with Do Not Track", async ({ page }) => {
      const beacons = await prepareVisitor(page, { doNotTrack: "1", automated: false });
      await openHome(page);
      expect(await page.evaluate(() => [navigator.doNotTrack, navigator.webdriver])).toEqual([
        "1",
        false,
      ]);
      await page.waitForTimeout(1000);
      expect(beacons).toEqual([]);
    });

    test("does not count an automated browser", async ({ page }) => {
      const beacons = await prepareVisitor(page, { doNotTrack: null, automated: true });
      await openHome(page);
      expect(await page.evaluate(() => [navigator.doNotTrack, navigator.webdriver])).toEqual([
        null,
        true,
      ]);
      await page.waitForTimeout(1000);
      expect(beacons).toEqual([]);
    });

    test("a reload is a new visit", async ({ page }) => {
      const beacons = await prepareVisitor(page, { doNotTrack: null, automated: false });
      await openHome(page);
      await expect.poll(() => beacons.length).toBe(1);
      await page.reload();
      await expect.poll(() => beacons.length).toBe(2);
      await page.waitForTimeout(1000);
      expect(beacons).toHaveLength(2);
    });
  });

  test("shows five projects, the technology ribbon and the contact address", async ({ page }) => {
    await openHome(page);
    const titles = page.locator("#work .card h3 a.open");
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
    const titles = page.locator("#work .card h3 a.open");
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

  test("opens every project as its own page, steps through them and returns", async ({ page }) => {
    await openHome(page);
    const story = page.locator("main#case");
    await page.locator("#work .card a.open").first().click();
    await expect(story).toBeVisible();
    await expect(page.locator("#main")).toBeHidden();
    await expect(story.locator("#caseTitle")).toBeFocused();
    for (const [index, name] of DIALOG_TITLES_DE.entries()) {
      await expect(page).toHaveURL(new RegExp(`#projekt/${PROJECT_ROUTES[index]}$`));
      await expect(story.locator("#caseTitle")).toContainText(name);
      await expect(page).toHaveTitle(new RegExp(`${name}.*Benjamin Riezler`));
      await expectNoHorizontalOverflow(page);
      await story.locator("#next").click();
    }
    await expect(page).toHaveURL(/#projekt\/ki-plattform$/);
    // The browser's back button goes to the project before.
    await page.goBack();
    await expect(story.locator("#caseTitle")).toContainText("Web-Migration");
    await story.locator("a.return").click();
    await expect(story).toBeHidden();
    await expect(page.locator("#work")).toBeVisible();
    await expect(page).toHaveTitle(/Benjamin Riezler/);
  });

  test("opens a project straight from its address", async ({ page }) => {
    await page.goto("./#projekt/uscreen");
    await expect(page.locator("main#case #caseTitle")).toContainText("UScreen");
    await expect(page.locator("#main")).toBeHidden();
  });

  test("translates an open project", async ({ page }) => {
    await openHome(page);
    const story = page.locator("main#case");
    await page.locator("#work .card a.open").first().click();
    await expect(story.locator("#caseTitle")).toContainText(
      "Mein KI-Betriebssystem für Riezler Digital",
    );
    await chooseLanguage(page, "en");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(story.locator("#caseTitle")).toContainText(
      "My AI operating system for Riezler Digital",
    );
    await expect(story.locator("#next")).toContainText("Next project");
    // On small screens the language switch sits in the menu: close it first.
    if ((await page.locator("#menu").getAttribute("aria-expanded")) === "true") {
      await page.keyboard.press("Escape");
    }
    await story.locator("a.return").click();
    await expect(story).toBeHidden();
    await expect(page.locator("#work h2")).toContainText("Selected projects");
  });

  test("explains the graph engine with a static upload example in both languages", async ({
    page,
  }) => {
    await openHome(page);
    await page.locator("#work .card a.open").first().click();
    const article = page.locator("main#case .casecopy");
    const demo = article.locator("figure");
    const steps = demo.getByRole("listitem");
    for (const language of ["de", "en"] as const) {
      const de = language === "de";
      if (!de) await chooseLanguage(page, language);
      await expect(article.locator(".lead")).toContainText("Rust");
      await expect(article).toContainText(de ? "S1 übernimmt" : "S1 handles");
      await expect(article).toContainText(de ? "Zum Schluss prüft S0" : "Finally, S0 checks");
      await expect(article).toContainText(de ? "wenn ich sie bestätige" : "Once I approve it");
      await expect(article.getByText(de ? "Projektgedächtnis" : "project memory")).toBeVisible();
      await expect(
        article.getByText(
          de ? "S1 bekommt den passenden Testhinweis" : "S1 gets a practical test suggestion",
        ),
      ).toBeVisible();
      const scope = article.getByText("North Star");
      await expect(scope).toContainText(
        de ? "erhält S1 diese Grenzen" : "S1 gets those boundaries",
      );
      await expect(scope).toContainText(de ? "S0 prüft am Ende" : "S0 then checks");
      await expect(article).toContainText("Quality Mode");
      await expect(article).toContainText("Prototype Mode");
      await expect(article).not.toContainText(/vertrieb|\bsales\b|CRM|Telegram|Control Center/i);
      await expect(demo.getByRole("button")).toHaveCount(0);
      await expect(demo.getByText(de ? "Zwei Kopien" : "Two copies")).toBeVisible();
      await expect(steps).toHaveCount(3);
      await expect(steps.nth(0)).toContainText(de ? "S0 · Fehleranalyse" : "S0 · Diagnosis");
      await expect(steps.nth(1)).toContainText(de ? "S1 · Korrektur" : "S1 · Fix");
      await expect(steps.nth(2)).toContainText(de ? "S0 · Abschlussprüfung" : "S0 · Final review");
      await expect(steps.nth(2).getByText(de ? "nur ein Foto" : "only one photo")).toBeVisible();
      await expectNoHorizontalOverflow(page);
    }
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
    const opener = page.locator("#work .card a.open").nth(2);
    await opener.focus();
    await page.keyboard.press("Enter");
    const story = page.locator("main#case");
    await expect(story).toBeVisible();
    await expect(story.locator("#caseTitle")).toContainText("UScreen");
    await expect(story.locator("#caseTitle")).toBeFocused();
    await story.locator("a.return").focus();
    await page.keyboard.press("Enter");
    await expect(story).toBeHidden();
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
