import { defineConfig, devices } from '@playwright/test'

/**
 * The verifier file you keep, opened from disk with the network off. Build
 * first (the kept file carries the verifier site build's files and list):
 *
 *   NETLIFY=true npm run generate:verifier && npm run build:kept-file && npm run test:e2e:kept
 *
 * Chromium by default. KEPT_ALL_BROWSERS=1 adds Firefox and WebKit, for
 * checking the file opens in each (playwright install firefox webkit first).
 */
const browsers = [
  { name: 'chromium', use: devices['Desktop Chrome'] },
  ...(process.env.KEPT_ALL_BROWSERS
    ? [{ name: 'firefox', use: devices['Desktop Firefox'] }, { name: 'webkit', use: devices['Desktop Safari'] }]
    : []),
]

export default defineConfig({
  testDir: './tests/e2e-kept',
  workers: 1,
  reporter: [['list']],
  timeout: 120_000,
  use: {
    offline: true,
    trace: 'retain-on-failure',
  },
  projects: browsers,
})
