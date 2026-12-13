import { test, expect, type Page } from "@playwright/test";
import { openHome } from "./support/page";

/**
 * The interactive glass knot in the hero: visible geometry, rotation,
 * materials, pause, full screen and the software fallback without WebGL.
 */

/** A small fingerprint of what the sculpture canvas shows right now. */
async function canvasSignature(page: Page): Promise<{ inked: number; hash: number }> {
  return page.evaluate(
    () =>
      new Promise<{ inked: number; hash: number }>((resolve) => {
        requestAnimationFrame(() => {
          const source = document.querySelector<HTMLCanvasElement>("#sculpture");
          if (!source) return resolve({ inked: 0, hash: 0 });
          const copy = document.createElement("canvas");
          copy.width = 96;
          copy.height = 96;
          const context = copy.getContext("2d", { willReadFrequently: true });
          if (!context) return resolve({ inked: 0, hash: 0 });
          context.drawImage(source, 0, 0, 96, 96);
          const pixels = context.getImageData(0, 0, 96, 96).data;
          let inked = 0;
          let hash = 0;
          for (let i = 0; i < pixels.length; i += 4) {
            if ((pixels[i + 3] ?? 0) > 24) inked += 1;
            hash = (hash * 31 + (pixels[i] ?? 0) + (pixels[i + 1] ?? 0) * 7) % 1_000_000_007;
          }
          resolve({ inked, hash });
        });
      }),
  );
}

test.describe("Glass knot", () => {
  // The test browser draws WebGL in software (SwiftShader). Large canvases
  // take long per frame, so give clicks and polls more room than the
  // 5-second defaults; a real GPU renders them smoothly.
  test.use({ actionTimeout: 20_000 });
  test.beforeEach(() => {
    test.slow();
  });

  test("is in the hero on load and draws visible geometry", async ({ page }) => {
    await openHome(page);
    const canvas = page.locator("#sculpture");
    await expect(canvas).toBeVisible();
    const box = await canvas.boundingBox();
    const viewport = page.viewportSize();
    expect(box && viewport && box.y < viewport.height, "knot starts in the first screen").toBe(
      true,
    );
    await expect
      .poll(async () => (await canvasSignature(page)).inked, { timeout: 20_000 })
      .toBeGreaterThan(400);
  });

  test("turns when dragged and from the keyboard", async ({ page, isMobile }) => {
    test.skip(isMobile, "dragging is covered with a mouse on tablet and desktop");
    // Reduced motion keeps the knot still, so only the drag and the keys can turn it.
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openHome(page);
    await page.waitForTimeout(400);
    // A screenshot shows what is composed on screen; reading a still WebGL canvas
    // from script returns an empty buffer, so a pixel comparison is the reliable way.
    const view = () => page.locator("#sculpture").screenshot({ animations: "allow" });
    const before = await view();
    const box = await page.locator("#sculpture").boundingBox();
    if (!box) throw new Error("no sculpture box");
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 120, y + 30, { steps: 8 });
    await page.mouse.up();
    await expect.poll(async () => (await view()).equals(before), { timeout: 20_000 }).toBe(false);

    const afterDrag = await view();
    await page.locator("#sculpture").focus();
    await page.keyboard.press("ArrowLeft");
    await expect
      .poll(async () => (await view()).equals(afterDrag), { timeout: 20_000 })
      .toBe(false);
  });

  test("has no material, playback or full-screen controls below the knot", async ({ page }) => {
    await openHome(page);
    await expect(page.locator("#sculpture")).toBeVisible();
    for (const selector of [
      ".studio-tools",
      "[data-material]",
      "#play",
      "#zoom",
      "dialog#studio",
    ]) {
      await expect(page.locator(selector), selector).toHaveCount(0);
    }
  });

  test("lets a finger scroll the page past the knot", async ({ page, isMobile }) => {
    test.skip(!isMobile, "touch scrolling is a phone concern");
    await openHome(page);
    const box = await page.locator("#sculpture").boundingBox();
    if (!box) throw new Error("no sculpture box");
    const x = Math.round(box.x + box.width / 2);
    const startY = Math.round(box.y + box.height * 0.8);
    const cdp = await page.context().newCDPSession(page);
    type TouchType = "touchStart" | "touchMove" | "touchEnd";
    const touch = (type: TouchType, y: number) =>
      cdp.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: type === "touchEnd" ? [] : [{ x, y }],
      });
    await touch("touchStart", startY);
    for (let step = 1; step <= 10; step += 1) await touch("touchMove", startY - step * 30);
    await touch("touchEnd", startY - 300);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(100);
  });

  test("falls back to software rendering without WebGL", async ({ page }) => {
    await page.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      // @ts-expect-error -- narrowed override for the test only
      HTMLCanvasElement.prototype.getContext = function (kind: string, ...rest: unknown[]) {
        if (kind === "webgl" || kind === "webgl2" || kind === "experimental-webgl") return null;
        return (original as (...args: unknown[]) => unknown).call(this, kind, ...rest);
      };
    });
    await openHome(page);
    await expect(page.locator("#stage")).toHaveClass(/\bsoftware\b/);
    await expect
      .poll(async () => (await canvasSignature(page)).inked, { timeout: 20_000 })
      .toBeGreaterThan(400);
  });
});
