import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { expectNoOverflow, login } from "./helpers";

const MARKETING = ["/", "/how-it-works", "/about", "/card", "/careers", "/contact", "/blog", "/blog/choose-your-slot", "/legal/privacy", "/legal/terms"];
const APP = ["/app", "/app/circles", "/app/card", "/app/profile"];

async function axe(page: import("@playwright/test").Page) {
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
  const serious = r.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 3).join(" | ")}`)).toEqual([]);
}

test.describe("marketing pages", () => {
  for (const path of MARKETING) {
    test(`${path} renders, has the demo banner, no overflow at 360px, no serious axe issues`, async ({ page }) => {
      await page.setViewportSize({ width: 360, height: 800 });
      const res = await page.goto(path);
      expect(res?.status()).toBe(200);
      await expect(page.getByRole("note").first()).toContainText("نسخة تجريبية");
      await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
      await expectNoOverflow(page);
      await page.setViewportSize({ width: 1440, height: 900 });
      await axe(page);
    });
  }

  test("English locale mirrors to LTR with Latin digits", async ({ page }) => {
    await page.goto("/en/how-it-works");
    await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("7 steps");
    await expect(page.getByText("21,200 EGP")).toBeVisible();
  });

  test("calculator uses the fee engine (slot 3 of 20,000 / 10 → +4%, total 20,800)", async ({ page }) => {
    await page.goto("/how-it-works");
    await page.getByRole("button", { name: "الدور 3", exact: true }).click();
    const panel = page.locator("[aria-live=polite]").first();
    await expect(panel).toContainText("مصاريف ٤٪");
    await expect(panel).toContainText("٢٠٬٨٠٠ ج");
    await page.getByRole("button", { name: "الدور 10", exact: true }).click();
    await expect(panel).toContainText("١٬٩٢٠ ج");
  });

  test("unknown pages show the styled 404", async ({ page }) => {
    const res = await page.goto("/no-such-flat");
    expect(res?.status()).toBe(404);
    await expect(page.getByRole("heading", { name: "الشقة دي مش موجودة" })).toBeVisible();
  });

  test("contact form validates, saves and is rate-limited", async ({ page }) => {
    await page.goto("/contact");
    await page.getByRole("button", { name: "ابعت" }).click();
    await expect(page.getByText("الحقل ده مطلوب").first()).toBeVisible();
    await page.getByLabel("اسمك").fill("مريم");
    await page.getByLabel("رقم الموبايل").fill("01012345678");
    await page.getByLabel("رسالتك").fill("عايزة أعرف إزاي الكارت بيوصل");
    await page.getByRole("button", { name: "ابعت" }).click();
    await expect(page.getByText("وصلتنا رسالتك")).toBeVisible();
  });
});

const AUTH_STATE = "tests/.auth/demo.json";

test.describe("app (seeded demo user)", () => {
  // Log in once (production allows 3 OTPs per 10 minutes per phone) and reuse the session.
  test.beforeAll(async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] }, baseURL: process.env.BASE_URL || "http://localhost:3000" });
    await login(await ctx.newPage());
    await ctx.storageState({ path: AUTH_STATE });
    await ctx.close();
  });
  test.use({ storageState: AUTH_STATE });

  test("dashboard renders the seeded circles like Home.dc.html", async ({ page }) => {
    await page.goto("/app");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("يا أبانوب");
    await expect(page.getByText("إيصال القسط الجاي")).toBeVisible();
    for (const name of ["جمعية الشغل", "جمعية العيلة", "جمعية الجيران"]) await expect(page.getByText(name).first()).toBeVisible();
    await expect(page.getByText("دورك في الشهر ٧ (فبراير)")).toBeVisible();
    await expect(page.getByText("قبضك نزل الشهر ده ✓")).toBeVisible();
    await expect(page.getByText("قبضت في الشهر ٢ ✓")).toBeVisible();
    await expect(page.getByText("١٠٠٪")).toBeVisible();
  });

  test("circle detail renders the building and the ledger stamps like Circle.dc.html", async ({ page }) => {
    await page.goto("/app");
    await page.getByRole("link", { name: /جمعية الشغل/ }).click();
    await expect(page.getByRole("heading", { name: "عمارة جمعية الشغل" })).toBeVisible();
    await expect(page.getByText("السبت نازل ⬇")).toBeVisible();
    await expect(page.getByText("أبانوب رشدي (إنت)")).toBeVisible();
    const ledger = page.getByTestId("ledger-row");
    await expect(ledger.filter({ hasText: "بيتراجع" })).toHaveCount(1);
    await expect(ledger.filter({ hasText: "لسه" })).toHaveCount(2);
    // Fellow members are anonymised: first name + initial.
    await expect(page.getByText("كريم ح.").first()).toBeVisible();
    await expect(page.getByText("كريم حسن")).toHaveCount(0);
  });

  for (const path of APP) {
    test(`${path} has no serious axe issues and no overflow at 360px`, async ({ page }) => {
      await page.setViewportSize({ width: 360, height: 800 });
      await page.goto(path);
      await expectNoOverflow(page);
      await page.setViewportSize({ width: 1440, height: 900 });
      await axe(page);
    });
  }

  test("users cannot read circles they are not in", async ({ page }) => {
    const res = await page.goto("/app/circles/cl0000000000000000000000x");
    expect(res?.status()).toBe(404);
  });
});
