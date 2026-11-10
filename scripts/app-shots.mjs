// Log in as the demo user through the real OTP flow, then screenshot app pages.
// node scripts/app-shots.mjs <outDir> <width> <path...>   (paths may contain {circle})
import { chromium } from "@playwright/test";
import path from "node:path";
import fs from "node:fs";

const [outDir, width, ...paths] = process.argv.slice(2);
const base = process.env.BASE_URL || "http://localhost:3000";
fs.mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: Number(width), height: 900 } });
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));

await page.goto(base + "/login", { waitUntil: "networkidle", timeout: 120000 });
await page.getByRole("button", { name: /أبانوب|Abanoub/ }).click();
await page.getByRole("status").getByRole("button").click({ timeout: 60000 });
await page.waitForURL(/\/app/, { timeout: 120000 });

let circle = "";
for (const p of paths) {
  let url = p;
  if (p.includes("{circle}")) {
    if (!circle) {
      await page.goto(base + "/app", { waitUntil: "networkidle" });
      circle = (await page.locator('a[href*="/app/circles/"]').first().getAttribute("href")).split("/").pop();
    }
    url = p.replace("{circle}", circle);
  }
  const res = await page.goto(base + url, { waitUntil: "networkidle", timeout: 120000 });
  await page.waitForTimeout(400);
  const name = (p.replace(/[{}]/g, "").replace(/[/?=&]+/g, "_").replace(/^_|_$/g, "") || "root") + `-${width}.png`;
  await page.screenshot({ path: path.join(outDir, name), fullPage: true });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  console.log(res?.status(), url, name, overflow > 0 ? `OVERFLOW ${overflow}px` : "");
}
if (errors.length) console.log("ERRORS:\n" + [...new Set(errors)].join("\n"));
await browser.close();
