import { createHash } from "node:crypto";
import { buildZones } from "./zones.mjs";
import { cpSync, mkdtempSync, rmSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, mergeConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
const editor = { plugins: [react()] };

const here = fileURLToPath(new URL(".", import.meta.url));
import { tmpdir } from "node:os";
const sourceRoot = fileURLToPath(new URL("../public/", import.meta.url));
const publicRoot = mkdtempSync(join(tmpdir(), "pereira-zonas-"));
process.once("exit", () => rmSync(publicRoot, { recursive: true, force: true }));
cpSync(sourceRoot, publicRoot, {recursive:true, filter: file => file !== join(sourceRoot,"data")});
buildZones(join(publicRoot,"data"));
const icons = ["icon-192.png", "icon-512.png"];

function listFiles(folder: string, prefix = ""): string[] {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const relative = prefix + entry.name;
    return entry.isDirectory()
      ? listFiles(join(folder, entry.name), relative + "/")
      : [relative];
  }).sort();
}

function appFiles(installable: boolean): Plugin {
  return {
    name: "pereira-app-files",
    apply: "build",
    transformIndexHtml: {
      order: "post",
      handler() {
        return installable ? [
          { tag: "link", attrs: { rel: "manifest", href: "/manifest.webmanifest" } },
          { tag: "script", attrs: { src: "/registrar-sw.js", defer: true }, injectTo: "body" },
        ] : [];
      },
    },
    generateBundle: {
      order: "post",
      handler(_options, bundle) {
        const extra = installable ? [...icons, "manifest.webmanifest"] : icons;
        const hash = createHash("sha256");
        for (const name of extra) {
          const source = readFileSync(join(here, "public", name));
          hash.update(name).update(source);
          this.emitFile({ type: "asset", fileName: name, source });
        }
        if (!installable) return;

        const register = 'if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(console.error);';
        this.emitFile({ type: "asset", fileName: "registrar-sw.js", source: register });
        const worker = readFileSync(join(here, "servicio.js"), "utf8");
        const publicFiles = listFiles(publicRoot);
        const paths = [...new Set(["index.html", ...extra, "registrar-sw.js", ...Object.keys(bundle), ...publicFiles])];
        hash.update(worker).update(register).update(JSON.stringify(paths));
        for (const name of publicFiles) hash.update(readFileSync(join(publicRoot, name)));
        for (const output of Object.values(bundle)) {
          hash.update(output.type === "asset" ? output.source : output.code);
        }
        this.emitFile({
          type: "asset",
          fileName: "sw.js",
          source: worker
            .replace("/* RUTAS */ []", JSON.stringify(paths.map((name) => name.split("/").map(encodeURIComponent).join("/"))))
            .replace("VERSION_DEL_BUILD", hash.digest("hex").slice(0, 16)),
        });
      },
    },
  };
}

export default defineConfig(({ mode }) => {
  if (mode === "electron") {
    cpSync(join(sourceRoot, "data/pereira-ampliada"), join(publicRoot, "data/pereira-ampliada"), { recursive: true });
  }
  const desktop = mode === "electron" || mode === "tauri";
  return mergeConfig(editor, {
    define: { "import.meta.env.VITE_ZONAS": JSON.stringify(mode === "electron" ? "0" : "1") },
    publicDir: publicRoot,
    plugins: [appFiles(!desktop)],
    build: { outDir: desktop ? "web/dist-" + mode : "web/dist" },
  });
});
