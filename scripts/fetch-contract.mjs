// Log in as the demo user and save their first contract PDF: node scripts/fetch-contract.mjs <out.pdf> [locale]
import { chromium } from "@playwright/test";
import fs from "node:fs";

const [out, locale = "ar"] = process.argv.slice(2);
const base = process.env.BASE_URL || "http://localhost:3000";
const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto(base + "/login", { waitUntil: "networkidle" });
await page.getByRole("button", { name: /أبانوب|Abanoub/ }).click();
await page.getByRole("status").getByRole("button").click();
await page.waitForURL(/\/app/);
await page.goto(base + "/app/circles");
const href = await page.getByRole("link", { name: /حمّل العقد|Download contract/ }).getAttribute("href");
const res = await page.request.get(base + href.replace(/locale=\w+/, `locale=${locale}`));
fs.writeFileSync(out, await res.body());
console.log(res.status(), out);
await browser.close();
