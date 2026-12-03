import { defineConfig, devices } from '@playwright/test'

/**
 * The verifier site in a browser, under the headers its built `_headers` sets
 * (tests/serve-dist.mjs, pointed at verify-site/dist). Build first:
 *
 *   ALEXANDRIA_SITE=verifier NETLIFY=true npm run generate && npm run test:e2e:verifier
 */
const PORT = 4320

export default defineConfig({
  testDir: './tests/e2e-verifier',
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
    env: { SERVE_DIST: 'verify-site/dist' },
    url: `http://localhost:${PORT}/verify`,
    reuseExistingServer: !process.env.CI,
  },
})
