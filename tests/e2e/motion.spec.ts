import { test, expect, type Page } from "@playwright/test";
import { openHome } from "./support/page";

/**
 * The calm sky behind the hero: 30 stars that keep their size and slowly
 * change brightness, one comet on a 27-second cycle, and a still page for
 * people who ask for reduced motion.
 */

type Star = { opacity: string | null; width: number; height: number };

function readStars(page: Page): Promise<Star[]> {
  return page.evaluate(() =>
    Array.from(document.querySelectorAll<SVGGraphicsElement>("[data-star]"), (node) => {
      const box = node.getBBox();
      return { opacity: node.getAttribute("opacity"), width: box.width, height: box.height };
    }),
  );
}

function cometAnimation(page: Page) {
  return page.evaluate(() => {
    const comet = document.querySelector(".meteor-track i");
    const animation = comet?.getAnimations()[0];
    if (!animation) return null;
    const timing = animation.effect?.getComputedTiming();
    return {
      duration: Number(timing?.duration),
      iterations: timing?.iterations,
      current: Number(animation.currentTime),
      playState: animation.playState,
    };
  });
}

test.describe("Sky", () => {
  test("has 30 stars that twinkle without changing size", async ({ page }) => {
    await openHome(page);
    const first = await readStars(page);
    expect(first).toHaveLength(30);
    await page.waitForTimeout(1_500);
    const later = await readStars(page);
    let changed = 0;
    for (const [index, star] of later.entries()) {
      const before = first[index];
      if (!before) throw new Error("star vanished");
      expect(star.width).toBeCloseTo(before.width, 5);
      expect(star.height).toBeCloseTo(before.height, 5);
      const opacity = Number(star.opacity);
      expect(opacity).toBeGreaterThanOrEqual(0.2);
      expect(opacity).toBeLessThanOrEqual(0.85);
      if (star.opacity !== before.opacity) changed += 1;
    }
    expect(changed, "brightness changes slowly over time").toBeGreaterThan(15);
  });

  test("runs the comet on an endless 27-second cycle", async ({ page }) => {
    await openHome(page);
    const comet = await cometAnimation(page);
    expect(comet).not.toBeNull();
    expect(comet?.duration).toBe(27_000);
    expect(comet?.iterations).toBe(Infinity);
    expect(comet?.playState).toBe("running");
    await page.waitForTimeout(500);
    const later = await cometAnimation(page);
    expect(Number(later?.current)).toBeGreaterThan(Number(comet?.current));
  });
});

test.describe("Reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("keeps the sky and the knot still", async ({ page }) => {
    await openHome(page);
    expect(await cometAnimation(page)).toBeNull();
    const first = await readStars(page);
    await page.waitForTimeout(1_000);
    const later = await readStars(page);
    expect(later.map((star) => star.opacity)).toEqual(first.map((star) => star.opacity));
    await expect(page.locator("#play")).toHaveAttribute("data-paused", "true");
    await expect(page.locator("#play")).toHaveAttribute("aria-label", "Animation starten");
  });
});
