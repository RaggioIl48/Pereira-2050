import { existsSync } from "node:fs";
import path from "node:path";
import { _electron as electron, expect, test, type Page } from "@playwright/test";

function packagedExecutable(architecture: string) {
  const directory = path.resolve("dist");
  const executables = process.platform === "win32"
    ? ["win-unpacked/Pereira 2050.exe"]
    : process.platform === "darwin"
      ? (architecture === "arm64" ? ["mac-arm64"] : ["mac", "mac-x64"])
        .map((folder) => folder + "/Pereira 2050.app/Contents/MacOS/Pereira 2050")
      : ["linux-unpacked/pereira-2050"];
  const binary = executables.map((name) => path.join(directory, name)).find(existsSync);
  if (!binary) throw new Error("No se encontró el ejecutable del paquete en " + directory);
  return binary;
}

async function sectors(page: Page) {
  const count = await page.locator("#sectores").textContent();
  return Number.parseInt(count ?? "", 10);
}

test("abre el mapa incluido, guarda los ajustes y libera los sectores lejanos", async ({}, info) => {
  const packaged = process.env.PEREIRA_PROBAR_PAQUETE === "1";
  const architecture = process.env.PEREIRA_ARQUITECTURA ?? process.arch;
  const translated = process.platform === "darwin" && process.arch === "arm64" && architecture === "x64";
  // A cold Rosetta launch may translate the Electron binaries before the window opens.
  if (translated) test.setTimeout(120_000);
  const userData = "--user-data-dir=" + info.outputPath("perfil");
  const graphics = process.platform === "darwin"
    ? ["--enable-unsafe-swiftshader"]
    : ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"];
  const app = await electron.launch({
    executablePath: packaged ? packagedExecutable(architecture) : undefined,
    args: [userData, ...graphics, ...(packaged ? [] : ["."])],
    timeout: translated ? 90_000 : 30_000,
  });
  try {
    const page = await app.firstWindow({ timeout: translated ? 90_000 : 30_000 });
    await expect(page).toHaveURL("app://pereira/");
    await expect(page.getByRole("heading", { name: "Plaza de Bolívar" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Instalar" })).toBeHidden();
    await expect(page.getByRole("status")).toHaveText("Disponible sin conexión");
    await expect.poll(() => sectors(page)).toBeGreaterThan(0);
    expect(await app.evaluate(({ app }) => ({
      isPackaged: app.isPackaged,
      architecture: process.arch,
    }))).toEqual({ isPackaged: packaged, architecture });

    await page.context().addInitScript(() => {
      const deleteBuffer = WebGL2RenderingContext.prototype.deleteBuffer;
      const probe = Object.assign(window, { releasedBuffers: 0 });
      WebGL2RenderingContext.prototype.deleteBuffer = function (buffer) {
        if (buffer) ++probe.releasedBuffers;
        deleteBuffer.call(this, buffer);
      };
    });

    await page.context().setOffline(true);
    await page.reload();
    await expect(page.getByRole("status")).toHaveText("Disponible sin conexión");
    await expect.poll(() => sectors(page)).toBeGreaterThan(0);
    await page.getByText("Ajustes", { exact: true }).click();
    const initial = await sectors(page);
    await page.getByLabel("Distancia de detalle").selectOption("lejos");
    await expect.poll(() => sectors(page)).toBeGreaterThan(initial);
    const expanded = await sectors(page);
    await page.getByLabel("Distancia de detalle").selectOption("cerca");
    await expect.poll(() => sectors(page)).toBeLessThan(expanded);
    await expect.poll(() => page.evaluate(() => (window as Window & { releasedBuffers?: number }).releasedBuffers ?? 0))
      .toBeGreaterThan(0);

    await page.getByLabel("Calidad de imagen").selectOption("baja");
    await page.reload();
    await page.getByText("Ajustes", { exact: true }).click();
    await expect(page.getByLabel("Calidad de imagen")).toHaveValue("baja");
    await expect(page.getByLabel("Distancia de detalle")).toHaveValue("cerca");
  } finally {
    await app.close();
  }
});
