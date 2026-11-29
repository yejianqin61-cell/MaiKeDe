import { defineConfig, devices } from "@playwright/test"

/**
 * Phase A acceptance project (docs/tasks/phase-a/test-01-e2e-tracer.md).
 *
 * The storefront and the Medusa backend are expected to be running already:
 *   storefront : http://localhost:8000 (override with E2E_STORE_URL)
 *   backend    : http://localhost:9100 (Admin at /app, override with E2E_ADMIN_URL)
 *
 * Nothing here starts the dev servers on purpose: the tracer must run against
 * the real, manually started local stack, and the acceptance run records which
 * URLs it hit.
 */
const STORE_URL =
  process.env.E2E_STORE_URL ??
  process.env.PLAYWRIGHT_BASE_URL ??
  "http://localhost:8000"
const ADMIN_URL = process.env.E2E_ADMIN_URL ?? "http://localhost:9100/app"

export default defineConfig({
  testDir: "./tests",
  // Turbopack compiles routes on first hit; give the first navigation room.
  timeout: 180_000,
  expect: { timeout: 20_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  forbidOnly: !!process.env.CI,
  reporter: [
    ["list"],
    ["html", { open: "never", outputFolder: "playwright-report" }],
  ],
  use: {
    baseURL: STORE_URL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "off",
    actionTimeout: 30_000,
    navigationTimeout: 90_000,
    locale: "en-US",
    viewport: { width: 1440, height: 900 },
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  metadata: { storeUrl: STORE_URL, adminUrl: ADMIN_URL },
})
