import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin } from "vite";

const root = fileURLToPath(new URL(".", import.meta.url));
const publicFiles = ["manifest.webmanifest", "icon-192.png", "icon-512.png"];

function offlineWorker(): Plugin {
  return {
    name: "pereira-sin-conexion",
    apply: "build",
    generateBundle: {
      order: "post",
      handler(_options, bundle) {
        const worker = readFileSync(new URL("./servicio.js", import.meta.url), "utf8");
        const paths = ["index.html", ...publicFiles, ...Object.keys(bundle).filter((name) => name !== "index.html")];
        const fingerprint = createHash("sha256").update(worker).update(JSON.stringify(paths));
        for (const file of publicFiles) {
          fingerprint.update(readFileSync(new URL("./public/" + file, import.meta.url)));
        }
        for (const output of Object.values(bundle)) {
          fingerprint.update(output.type === "asset" ? output.source : output.code);
        }
        this.emitFile({
          type: "asset",
          fileName: "sw.js",
          source: worker
            .replace("/* RUTAS */ []", JSON.stringify(paths))
            .replace("VERSION_DEL_BUILD", fingerprint.digest("hex").slice(0, 16)),
        });
      },
    },
  };
}

export default defineConfig(({ mode }) => ({
  root,
  base: "./",
  plugins: mode === "electron" ? [] : [offlineWorker()],
  build: { outDir: mode === "electron" ? "dist-electron" : "dist" },
}));
