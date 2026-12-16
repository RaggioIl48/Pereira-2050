import { expect, test, type Page } from "@playwright/test";

async function checkEditor(page: Page) {
  await expect(page.getByRole("heading", { name: "Pereira 3D" })).toBeVisible();
  await expect(page.getByTestId("world-loading")).toHaveCount(0, { timeout: 120_000 });
  await expect(page.getByTestId("world-error")).toHaveCount(0);
  await expect(page.locator("canvas")).toBeVisible();
  expect(await page.getByTestId("student-places").locator("option").count()).toBeGreaterThan(3);
}

test("instala el editor y vuelve a abrir la ciudad y las herramientas sin conexión", async ({ page, context }) => {
  test.setTimeout(240_000);
  await page.goto("/");
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller)), { timeout: 120_000 }).toBe(true);
  const cdp = await context.newCDPSession(page);
  const { installabilityErrors } = await cdp.send("Page.getInstallabilityErrors");
  expect(installabilityErrors).toEqual([]);

  await context.setOffline(true);
  await page.reload({ waitUntil: "domcontentloaded" });
  await checkEditor(page);
  await page.getByTestId("student-edit").click();
  await expect(page.getByTestId("student-tool-plant")).toBeVisible();
});
