import { expect, test } from "@playwright/test";
import { PNG } from "./helpers";

test("a new user joins slot 5 of 20,000 / 10 months and sees it on /app with the right installments", async ({ page }) => {
  const phone = "0101" + String(Date.now()).slice(-7);
  const next = () => page.getByRole("button", { name: "التالي ←" }).click();

  await page.goto("/join");
  await expect(page.getByRole("heading", { name: "عايز تقبض كام؟" })).toBeVisible();
  await page.getByRole("button", { name: "٢٠٬٠٠٠", exact: true }).click();
  await next();

  await expect(page.getByRole("heading", { name: "الجمعية تكمّل قد إيه؟" })).toBeVisible();
  await page.getByRole("button", { name: /١٠ شهور/ }).click();
  await next();

  await expect(page.getByRole("heading", { name: "تقبض إمتى؟" })).toBeVisible();
  await page.getByRole("button", { name: /^الدور 5 ·/ }).click();
  await expect(page.getByRole("complementary", { name: "ملخص الجمعية" })).toContainText("٢٬٠٠٠ ج");
  await next();

  await expect(page.getByRole("heading", { name: "هتدفع إزاي؟" })).toBeVisible();
  await page.getByRole("radiogroup").getByText("إنستاباي", { exact: true }).click();
  await next();

  // Step 5: log in inline (choices are kept in the URL), then the mock ID upload.
  await expect(page.getByRole("heading", { name: "ارفع بطاقتك" })).toBeVisible();
  await page.getByLabel("رقم الموبايل").fill(phone);
  await page.getByLabel(/اسمك/).fill("تجربة آلية");
  await page.getByRole("button", { name: "ابعتلي الكود" }).click();
  await page.getByRole("status").getByRole("button").click();
  await expect(page.getByTestId("up-front")).toBeAttached();
  await page.getByTestId("up-front").setInputFiles(PNG);
  await expect(page.getByText("الوش اترفع")).toBeVisible();
  await page.getByTestId("up-back").setInputFiles(PNG);
  await expect(page.getByText("الضهر اترفع")).toBeVisible();
  await next();

  await expect(page.getByRole("heading", { name: "عنوانك والعقد" })).toBeVisible();
  await page.getByLabel("العنوان بالتفصيل").fill("شارع التحرير، عمارة ٥، الدور ٣");
  await page.getByText("قريت العقد وموافق").click();
  await next();

  await expect(page.getByRole("heading", { name: "راجع وأكّد" })).toBeVisible();
  await page.getByRole("button", { name: "أكّد الجمعية" }).click();
  await expect(page.getByRole("heading", { name: "مبروك، إنت في الجمعية!" })).toBeVisible();

  await page.getByRole("link", { name: "روح لجمعياتي" }).click();
  await page.waitForURL(/\/app$/);
  const card = page.getByRole("link", { name: /١٠ أعضاء · ٢٬٠٠٠ شهريًا/ });
  await expect(card).toBeVisible();
  await expect(card).toContainText("دورك في الشهر ٥");
  await expect(page.getByText("إيصال القسط الجاي")).toBeVisible();

  await card.click();
  await page.getByText("أقساطك في الجمعية دي").click();
  const rows = page.getByTestId("my-installment");
  await expect(rows).toHaveCount(10);
  for (let i = 0; i < 10; i++) await expect(rows.nth(i)).toContainText("٢٬٠٠٠ ج");

  const pdf = await page.request.get((await page.getByRole("link", { name: "حمّل العقد" }).getAttribute("href"))!);
  expect(pdf.status()).toBe(200);
  expect(pdf.headers()["content-type"]).toBe("application/pdf");
});
