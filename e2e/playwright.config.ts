import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  retries: 0,
  use: { trace: "on-first-retry" },
  webServer: [
    {
      command: "corepack pnpm --filter @deliup/customer-web dev",
      url: "http://127.0.0.1:3000",
      reuseExistingServer: true,
      timeout: 120_000,
    },
    {
      command: "corepack pnpm --filter @deliup/operations-web dev",
      url: "http://127.0.0.1:3001/entrar",
      reuseExistingServer: true,
      timeout: 120_000,
    },
  ],
  projects: [
    { name: "customer", testMatch: /customer.spec.ts/, use: { ...devices["Desktop Chrome"], baseURL: "http://127.0.0.1:3000" } },
    { name: "customer-mobile", testMatch: /customer.spec.ts/, use: { ...devices["Pixel 5"], baseURL: "http://127.0.0.1:3000" } },
    { name: "operations", testMatch: /operations.spec.ts/, use: { ...devices["Desktop Chrome"], baseURL: "http://127.0.0.1:3001" } },
  ],
});
