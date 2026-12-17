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
    args: ["--user-data-dir=" + info.outputPath("perfil"), ...graphics, ...(packaged ? [] : ["."]), "--sin-conexion"],
    timeout: 60_000,
  });
  try {
    const page = await app.firstWindow({ timeout: 60_000 });
    await expect(page).toHaveURL("app://pereira/");
    await expect(page.getByRole("heading", { name: "Pereira 3D" })).toBeVisible();
    await expect(page.getByTestId("world-loading")).toHaveCount(0, { timeout: 90_000 });
    await expect(page.getByTestId("world-error")).toHaveCount(0);
    await expect(page.locator("canvas")).toBeVisible();
    await expect(page.getByLabel("Zona", { exact: true })).toHaveValue("full");
    await expect(page.getByLabel("Distancia de detalle")).toHaveValue("Infinity");
    const places = page.getByTestId("student-places");
    await expect(places.locator('option[value="airport"]')).toHaveCount(1);
    await places.selectOption("airport");
    await page.getByTestId("student-edit").click();
    await expect(page.getByTestId("student-tool-plant")).toBeVisible();
    await page.getByText("Más opciones").click();
    await page.getByTestId("student-advanced").click();
    await expect(page.getByTestId("toolbox-toggle")).toBeVisible();
    expect(await app.evaluate(({ app }) => ({ isPackaged: app.isPackaged, architecture: process.arch })))
      .toEqual({ isPackaged: packaged, architecture });
  } finally {
    await app.close();
  }
});
