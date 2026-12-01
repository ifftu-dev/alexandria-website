import { defineConfig, devices } from '@playwright/test'

/**
 * The browser checks that need the built site rather than a deploy: the
 * per-page policy from dist/_headers and the verifier module it allows.
 * tests/serve-dist.mjs serves `dist/` with those headers applied the way
 * Netlify applies them. Build first:
 *
 *   npm run generate && npm run test:e2e:local
 *
 * The third-party suites in tests/e2e still need a deployed site
 * (playwright.config.ts says why).
 */
const PORT = 4319

export default defineConfig({
  testDir: './tests/e2e-local',
  workers: 1,
  reporter: [['list']],
  timeout: 30_000,
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
    ...devices['Desktop Chrome'],
  },
  webServer: {
    command: `node tests/serve-dist.mjs ${PORT}`,
    url: `http://localhost:${PORT}/`,
    reuseExistingServer: !process.env.CI,
  },
})
