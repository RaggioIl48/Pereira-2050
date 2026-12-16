import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

import { join } from "node:path";
import { tmpdir } from "node:os";
import { cpSync, mkdtempSync, rmSync } from "node:fs";
import { buildZones } from "./web/zones.mjs";

function cityFiles() {
  const folder = mkdtempSync(join(tmpdir(), "pereira-main-"));
  process.once("exit", () => rmSync(folder, {recursive: true, force: true}));
  cpSync("public", folder, {recursive: true});
  buildZones(join(folder, "data"));
  return folder;
}
export default defineConfig({
  publicDir: cityFiles(),
  plugins: [react()],
  server: {
    port: 5173,
    host: true,
  },
});
