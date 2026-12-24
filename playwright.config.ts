import { defineConfig, devices } from "@playwright/test";

// Drives the example app (vite.example.config.ts) in headless Chromium.
// One-time setup on a new machine: npx playwright install chromium
export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  reporter: [["list"]],
  use: { baseURL: "http://localhost:5173", trace: "retain-on-failure" },
  expect: { toHaveScreenshot: { maxDiffPixelRatio: 0.002 } },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 } } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
  webServer: {
    command: "npx vite --config vite.example.config.ts",
    url: "http://localhost:5173",
    reuseExistingServer: true,
  },
});
