import { defineConfig, devices } from "@playwright/test";

// E2E_PORT lets a worktree test against its own dev server when 5173 is serving another checkout.
const PORT = Number(process.env.E2E_PORT ?? 5173);
const ORIGIN = `http://127.0.0.1:${PORT}`;

// Browser tests start a local copy of the editor.
export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: 0,
  workers: 1,
  reporter: "list",
  use: {
    baseURL: ORIGIN,
    trace: "on-first-retry",
    // The app opens in the guided student editor. The older specs drive the full toolbox, so they start in
    // the advanced mode; the student specs replace this with an empty storage state.
    storageState: { cookies: [], origins: [{ origin: ORIGIN, localStorage: [{ name: "pereira3d.ui.mode", value: "advanced" }] }] },
  },
  webServer: {
    command: `npm run dev -- --host 127.0.0.1 --port ${PORT}`,
    url: ORIGIN,
    reuseExistingServer: !process.env.CI,
    timeout: 30000,
  },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        launchOptions: {
          args: ["--use-gl=angle", "--use-angle=swiftshader", "--no-sandbox"],
        },
      },
    },
  ],
});
