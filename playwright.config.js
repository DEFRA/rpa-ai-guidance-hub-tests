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

// The CSS viewport of a 1280 by 800 laptop at 125% scaling
const SMALL_LAPTOP = { width: 1024, height: 640 }

// Written by auth.setup.js; every signed-in project starts from it
const storageState = 'playwright/.auth/user.json'

// The upload journey adds a version to a live guide each run, which the UI
// can't delete, so only the `upload` profile runs it
const upload = /@upload/

// Accessibility checks are engine-independent and slow, so they run once
const accessibility = /accessibility\/.*\.test\.js/

/**
 * A browser project that signs in and discovers guides first. It never runs
 * the upload journey, whatever is passed to Playwright.
 *
 * @param {string} name - The project name.
 * @param {object} device - A Playwright device descriptor.
 * @returns {import('@playwright/test').Project} The project.
 */
function browserProject (name, device) {
  return {
    name,
    use: { ...device, storageState },
    dependencies: ['discover'],
    testIgnore: accessibility,
    grepInvert: upload
  }
}

// Chrome and Edge on desktop, and Chrome on a small laptop. Both use the
// Chromium Playwright bundles: branded Chrome and Edge have no Linux arm64
// build, so `channel` would break the image on arm64. Edge differs from
// Chrome only in its user agent here.
const chrome = devices['Desktop Chrome']
const edge = devices['Desktop Edge']
// A 1280 by 800 screen at Windows' default 125% scaling: below the UI's
// 1100px breakpoint, where the hub's filters stack above the list and a
// guide's contents leave the side column
const smallLaptop = { ...chrome, viewport: SMALL_LAPTOP }

const accessibilityProject = {
  name: 'accessibility',
  use: { ...chrome, storageState },
  dependencies: ['discover'],
  testMatch: accessibility
}

// Finds the environment's guides, so no test depends on their titles
const discoverProject = {
  name: 'discover',
  testMatch: /discover\.setup\.js/,
  use: { ...chrome, storageState },
  dependencies: ['setup']
}

// Makes its own guide, so it needs no others discovered
const uploadProject = {
  name: 'upload',
  use: { ...chrome, storageState },
  dependencies: ['setup'],
  grep: upload
}

/**
 * The projects each profile runs, after signing in. The CDP Portal passes
 * only PROFILE, so each profile is one name. As in
 * rpa-ai-guidance-hub-perf-tests, uploads run only in `upload`, and no
 * profile runs them beside other journeys.
 */
const PROFILES = {
  // Every journey once, to prove the suite and environment work
  smoke: [discoverProject, browserProject('chrome', chrome)],
  // Every journey in every browser, and the accessibility checks
  full: [
    discoverProject,
    browserProject('chrome', chrome),
    browserProject('edge', edge),
    browserProject('chrome:small-laptop', smallLaptop),
    accessibilityProject
  ],
  upload: [uploadProject]
}

// CDP passes PROFILE, chosen in the Portal; rpa-ai-guidance-hub-dev passes
// JOURNEY_PROFILE, which wins. Either can be in upper or lower case.
const profile = (process.env.JOURNEY_PROFILE || process.env.PROFILE || 'full')
  .toLowerCase()

if (!Object.hasOwn(PROFILES, profile)) {
  throw new Error(`Unknown profile '${profile}'. Expected one of: ${
    Object.keys(PROFILES).join(', ')}`)
}

// Playwright only reads a default export from its config file
export default defineConfig({
  testDir: './tests/e2e',
  testMatch: '**/*.test.js',

  // Every test signs in as the same user, whose pins, bookmarks and reading
  // preferences tests change and restore; parallel runs would collide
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
    // A missing element fails in seconds, not at the 60s test timeout
    actionTimeout: 15_000,
    trace: isCdp ? 'on-first-retry' : 'on',
    screenshot: 'only-on-failure',
    video: isCdp ? 'off' : 'on'
  },

  projects: [
    { name: 'setup', testMatch: /auth\.setup\.js/ },
    ...PROFILES[profile]
  ],

  timeout: 60_000,
  expect: {
    timeout: 10_000
  }
})
