import { test } from "@playwright/test";
import { login } from "./helpers";

/** Visual snapshots at 1440 and 390 for side-by-side comparison with design-reference (see docs/VISUAL_QA.md). */
const PUBLIC = [
  ["home", "/"],
  ["how", "/how-it-works"],
  ["about", "/about"],
  ["card", "/card"],
  ["careers", "/careers"],
  ["contact", "/contact"],
  ["blog", "/blog"],
  ["legal", "/legal/privacy"],
  ["join", "/join?step=3"],
] as const;
const PRIVATE = [
  ["dashboard", "/app"],
  ["circle", "/app/circles"],
] as const;

for (const width of [1440, 390]) {
  test(`screenshots at ${width}px`, async ({ page }) => {
    test.setTimeout(300_000);
    await page.setViewportSize({ width, height: 900 });
    for (const [name, path] of PUBLIC) {
      await page.goto(path, { waitUntil: "networkidle" });
      await page.screenshot({ path: `tests/screenshots/${name}-${width}.png`, fullPage: true });
    }
    await login(page);
    for (const [name, path] of PRIVATE) {
      await page.goto(path, { waitUntil: "networkidle" });
      await page.screenshot({ path: `tests/screenshots/${name}-${width}.png`, fullPage: true });
    }
  });
}
