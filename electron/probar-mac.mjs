import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const executable = process.argv[2];
if (!executable) throw new Error("Indica la ruta al ejecutable de Pereira 2050");

const profile = await mkdtemp(join(tmpdir(), "pereira-electron-prueba-"));
try {
  const child = spawn(resolve(executable), [
    "--comprobar", "--user-data-dir=" + profile, "--enable-unsafe-swiftshader",
  ], { stdio: "inherit" });
  const timeout = setTimeout(() => child.kill("SIGKILL"), 105_000);
  try {
    const code = await new Promise((done, reject) => {
      child.once("error", reject);
      child.once("exit", done);
    });
    if (code !== 42) throw new Error("La comprobación de Electron terminó con código " + code);
  } finally {
    clearTimeout(timeout);
  }
} finally {
  await rm(profile, { recursive: true, force: true, maxRetries: 3, retryDelay: 200 });
}
