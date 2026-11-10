import { expect, type Page } from "@playwright/test";

/** Logs in through the real phone + OTP flow (the dev toast exposes the code). */
export async function login(page: Page, phone = "01000000001", name?: string) {
  await page.goto("/login");
  await page.getByLabel(/رقم الموبايل|Mobile number/).fill(phone);
  if (name) await page.getByLabel(/اسمك|Your name/).fill(name);
  await page.getByRole("button", { name: /ابعتلي الكود|Send me the code/ }).click();
  await page.getByRole("status").getByRole("button").click();
  await page.waitForURL(/\/app/);
}

export const PNG = {
  name: "id.png",
  mimeType: "image/png",
  buffer: Buffer.from("89504E470D0A1A0A0000000D49484452000000010000000108060000001F15C4890000000D49444154789C6360000002000100E221BC330000000049454E44AE426082", "hex"),
};

export async function expectNoOverflow(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
}
