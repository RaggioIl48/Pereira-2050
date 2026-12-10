import { expect, test, type Page } from "@playwright/test";

async function renderedSectors(page: Page) {
  const text = await page.locator("#sectores").textContent();
  return Number.parseInt(text ?? "", 10);
}

test("abre la zona, libera geometría distante y conserva los ajustes", async ({ page }) => {
  await page.addInitScript(() => {
    const deleteBuffer = WebGL2RenderingContext.prototype.deleteBuffer;
    const probe = Object.assign(window, { releasedBuffers: 0 });
    WebGL2RenderingContext.prototype.deleteBuffer = function (...args) {
      if (args[0]) ++probe.releasedBuffers;
      deleteBuffer.apply(this, args);
    };
  });

  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Plaza de Bolívar" })).toBeVisible();
  await expect(page.locator("canvas")).toBeVisible();
  await expect.poll(() => renderedSectors(page)).toBeGreaterThan(0);
  await page.getByText("Ajustes", { exact: true }).click();
  const initial = await renderedSectors(page);
  await page.getByLabel("Distancia de detalle").selectOption("lejos");
  await expect.poll(() => renderedSectors(page)).toBeGreaterThan(initial);
  const far = await renderedSectors(page);
  await page.getByLabel("Distancia de detalle").selectOption("cerca");
  await expect.poll(() => renderedSectors(page)).toBeLessThan(far);
  await expect.poll(() => page.evaluate(() => (window as Window & { releasedBuffers?: number }).releasedBuffers ?? 0))
    .toBeGreaterThan(0);
  const near = await renderedSectors(page);
  await page.getByLabel("Distancia de detalle").selectOption("lejos");
  await expect.poll(() => renderedSectors(page)).toBeGreaterThan(near);
  await page.getByLabel("Calidad de imagen").selectOption("baja");
  await page.reload();
  await page.getByText("Ajustes", { exact: true }).click();
  await expect(page.getByLabel("Calidad de imagen")).toHaveValue("baja");
  await expect(page.getByLabel("Distancia de detalle")).toHaveValue("lejos");
});

test("Chromium reconoce la aplicación y la zona abre sin conexión", async ({ page, context }) => {
  await page.goto("/");
  await expect(page.getByRole("status")).toHaveText("Disponible sin conexión");
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
  const cdp = await context.newCDPSession(page);
  const { installabilityErrors } = await cdp.send("Page.getInstallabilityErrors");
  expect(installabilityErrors).toEqual([]);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole("status")).toHaveText("Disponible sin conexión");
  await expect(page.locator("canvas")).toBeVisible();
  await expect.poll(() => renderedSectors(page)).toBeGreaterThan(0);
});
