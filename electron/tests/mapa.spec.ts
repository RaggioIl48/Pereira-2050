import { existsSync } from "node:fs";
import path from "node:path";
import { _electron as electron, expect, test } from "@playwright/test";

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

test("abre sin conexión la ciudad ampliada y permite activar las herramientas", async ({}, info) => {
  test.setTimeout(180_000);
  const packaged = process.env.PEREIRA_PROBAR_PAQUETE === "1";
  const architecture = process.env.PEREIRA_ARQUITECTURA ?? process.arch;
  const graphics = process.platform === "darwin"
    ? ["--enable-unsafe-swiftshader"]
    : ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"];
  const app = await electron.launch({
    executablePath: packaged ? packagedExecutable(architecture) : undefined,
    args: ["--user-data-dir=" + info.outputPath("perfil"), ...graphics, ...(packaged ? [] : ["."])],
    timeout: 60_000,
  });
  try {
    const page = await app.firstWindow({ timeout: 60_000 });
    await expect(page).toHaveURL("app://pereira/");
    // Prevent network access while preserving Electron's local app:// origin.
    await page.context().route(/^https?:/, (route) => route.abort());
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { name: "Pereira 3D" })).toBeVisible();
    await expect(page.getByTestId("world-loading")).toHaveCount(0, { timeout: 90_000 });
    await expect(page.getByTestId("world-error")).toHaveCount(0);
    await expect(page.locator("canvas")).toBeVisible();
    expect(await page.getByTestId("student-places").locator("option").count()).toBeGreaterThan(3);
    await page.getByTestId("student-edit").click();
    await expect(page.getByTestId("student-tool-plant")).toBeVisible();
    expect(await app.evaluate(({ app }) => ({ isPackaged: app.isPackaged, architecture: process.arch })))
      .toEqual({ isPackaged: packaged, architecture });
  } finally {
    await app.close();
  }
});
