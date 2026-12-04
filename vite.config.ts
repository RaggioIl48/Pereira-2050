import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Vite serves and bundles the React editor.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    host: true,
  },
});
