import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

// Unit and integration tests run in a simulated browser environment.
export default defineConfig({
  plugins: [react()],
  test: {
    globals: true,
    environment: "jsdom",
    setupFiles: [],
    include: ["tests/unit/**/*.test.ts", "tests/integration/**/*.test.tsx"],
  },
});
