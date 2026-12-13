import { defineConfig } from "@playwright/test";

/**
 * End-to-end tests against a running Seatwise on a LOCAL database.
 *   npm run build && npm start      (or npm run dev)
 *   npm run test:e2e
 * Uses your installed Google Chrome. Set CHROME_PATH to use another Chromium binary, E2E_BASE_URL for another port.
 */
const baseURL = process.env.E2E_BASE_URL ?? "http://localhost:3000";

export default defineConfig({
  testDir: "e2e",
  globalSetup: "./e2e/global-setup.ts",
  globalTeardown: "./e2e/global-teardown.ts",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 60_000,
  reporter: [["list"]],
  use: {
    baseURL,
    viewport: { width: 1280, height: 900 },
    screenshot: "only-on-failure",
    ...(process.env.CHROME_PATH ? { launchOptions: { executablePath: process.env.CHROME_PATH, args: ["--no-sandbox"] } } : { channel: "chrome" }),
  },
  webServer: process.env.E2E_BASE_URL ? undefined : { command: "npm run dev", url: baseURL, reuseExistingServer: true, timeout: 180_000 },
});
