// Quick screenshot helper: node scripts/shots.mjs <outDir> <width> <path...>
import { chromium } from "@playwright/test";
import path from "node:path";
import fs from "node:fs";

const [outDir, width, ...paths] = process.argv.slice(2);
const base = process.env.BASE_URL || "http://localhost:3000";
fs.mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: Number(width), height: 900 } });
if (process.env.COOKIE) {
  await ctx.addCookies([{ name: "authjs.session-token", value: process.env.COOKIE, url: base }]);
}
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
for (const p of paths) {
  const res = await page.goto(base + p, { waitUntil: "networkidle", timeout: 120000 });
  await page.waitForTimeout(400);
  const name = (p.replace(/[/?=&]+/g, "_").replace(/^_|_$/g, "") || "home") + `-${width}.png`;
  await page.screenshot({ path: path.join(outDir, name), fullPage: true });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  console.log(res?.status(), p, name, overflow > 0 ? `OVERFLOW ${overflow}px` : "");
}
if (errors.length) console.log("ERRORS:\n" + [...new Set(errors)].join("\n"));
await browser.close();
