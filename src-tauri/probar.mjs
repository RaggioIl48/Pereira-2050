import { spawn } from "node:child_process";
import { resolve } from "node:path";

const path = process.argv[2];
if (!path) throw new Error("Indica la ruta al ejecutable empaquetado de Tauri.");
const app = spawn(resolve(path), ["--comprobar"], { stdio: "inherit" });
const deadline = setTimeout(() => {
  console.error("La prueba de la aplicación no respondió antes del límite.");
  app.kill();
  process.exitCode = 1;
}, 60_000);
app.on("error", (error) => {
  clearTimeout(deadline);
  console.error(error.message);
  process.exitCode = 1;
});
app.on("exit", (code) => {
  clearTimeout(deadline);
  if (code === 42) {
    console.log("La aplicación nativa cargó la zona local, guardó los ajustes y liberó geometría.");
  } else {
    console.error("La comprobación nativa no terminó correctamente (código " + code + ").");
    process.exitCode = 1;
  }
});
