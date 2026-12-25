import { defineConfig, devices } from "@playwright/test";
import { SERVER_LOG } from "./tests/e2e/server-log";

const port = 3100;
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: "list",
  // Room for a database that is far away or has just woken up.
  timeout: 120_000,
  expect: { timeout: 15_000 },
  use: {
    baseURL,
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "chromium",
      testIgnore: /settings\.spec\.ts/,
      use: { ...devices["Desktop Chrome"] },
    },
    {
      name: "webkit",
      testMatch: /(site|booking|staff|admin|clinic|phone)\.spec\.ts/,
      // public/sw.js is tested in Chromium. Playwright can not cut the internet of a service worker here.
      use: { ...devices["Desktop Safari"], serviceWorkers: "block" },
    },
    {
      // The clinic settings change every page, so they wait until no other test is looking.
      name: "settings",
      testMatch: /settings\.spec\.ts/,
      dependencies: ["chromium", "webkit"],
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: {
    // The output goes to a file, because the tests read their login codes from it.
    command: `npx next start --hostname 127.0.0.1 --port ${port} > "${SERVER_LOG}" 2>&1`,
    // Tests never use real payments or send real emails, whatever .env.local says.
    env: {
      BETTER_AUTH_URL: baseURL,
      PAYMENTS_MODE: "mock",
      RESEND_API_KEY: "",
      ONLINE_BOOKING_ENABLED: "true",
    },
    url: baseURL,
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
