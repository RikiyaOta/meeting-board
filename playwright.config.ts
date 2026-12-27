import { defineConfig, devices } from "@playwright/test";

const PORT = 8787;

/** 本番と同じように、ビルドしたファイルを wrangler dev（Workers の静的アセット）で配信して確かめる */
export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : [["list"]],
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    locale: "ja-JP",
    timezoneId: "Asia/Tokyo",
    trace: "on-first-retry",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 5"] } },
  ],
  webServer: {
    command: "pnpm e2e:server",
    url: `http://127.0.0.1:${PORT}/`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    // 既定の SIGKILL は pnpm の子プロセス（wrangler）まで届かず、終了できなくなる
    gracefulShutdown: { signal: "SIGTERM", timeout: 10_000 },
  },
});
