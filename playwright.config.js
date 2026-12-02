import { defineConfig, devices } from '@playwright/test'

// CDP injects ENVIRONMENT; rpa-ai-guidance-hub-dev sets it to `local`, and a
// run straight from a developer's shell leaves it unset
const environment = process.env.ENVIRONMENT
const isCdp = Boolean(environment) && environment !== 'local'

// UI_BASE_URL wins when set, as rpa-ai-guidance-hub-dev sets it to the UI's
// container address; otherwise CDP's URL, or a UI on this machine
const cdpUiUrl =
  `https://rpa-ai-guidance-hub-ui.${environment}.cdp-int.defra.cloud`
const baseURL = process.env.UI_BASE_URL ??
  (isCdp ? cdpUiUrl : 'http://localhost:3000')

// CDP routes outbound browser traffic through its squid proxy
const proxy = process.env.HTTP_PROXY
  ? { server: process.env.HTTP_PROXY }
  : undefined

// Playwright only reads a default export from its config file
export default defineConfig({
  testDir: './tests/e2e',
  testMatch: '**/*.test.js',

  fullyParallel: false,
  forbidOnly: isCdp,
  retries: isCdp ? 2 : 0,
  workers: 1,

  reporter: [
    ['list'],
    ['allure-playwright', { resultsDir: 'allure-results' }]
  ],

  use: {
    baseURL,
    proxy,
    headless: true,
    trace: isCdp ? 'on-first-retry' : 'on',
    screenshot: 'only-on-failure',
    video: isCdp ? 'off' : 'on'
  },

  // Desktop and mobile engines that cover the GOV.UK browser support list
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
    { name: 'mobile:ios-safari', use: { ...devices['iPhone 15'] } },
    { name: 'mobile:android-chrome', use: { ...devices['Pixel 7'] } }
  ],

  timeout: 60_000,
  expect: {
    timeout: 10_000
  }
})
