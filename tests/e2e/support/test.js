// @ts-check
import { randomInt } from 'node:crypto'

import { test as base, expect } from '@playwright/test'

import { readDiscoveredGuides, termsFromGuides } from './discovery.js'
import { createBookmarkPage } from './pages/bookmark-page.js'
import { createGuidePage } from './pages/guide-page.js'
import { createHubPage } from './pages/hub-page.js'
import { createUploadJourney } from './pages/upload-journey.js'
import {
  hasCase,
  isPinned,
  readReadingPreferences,
  removeCase,
  saveReadingPreferences,
  setPinned
} from './state.js'

/**
 * Storage state for a visitor who has not signed in.
 */
const signedOut = { cookies: [], origins: [] }

/**
 * Sends the browser's requests for the uploader to where this run can reach
 * it. The UI tells the browser to upload to CDP_UPLOADER_BROWSER_URL, which
 * rpa-ai-guidance-hub-dev sets to http://localhost:7337 for a browser on the
 * developer's machine. Inside the suite's container that is the container
 * itself, so the dev repo also sets CDP_UPLOADER_URL to the uploader's
 * container address. Does nothing unless both are set, as on CDP.
 *
 * The uploader redirects back to the page the upload came from, so only
 * the upload itself needs sending elsewhere.
 *
 * @param {import('@playwright/test').Page} page - The page that uploads.
 */
async function routeToUploader (page) {
  const browserUrl = process.env.CDP_UPLOADER_BROWSER_URL
  const reachableUrl = process.env.CDP_UPLOADER_URL

  if (!browserUrl || !reachableUrl) {
    return
  }

  const { origin } = new URL(browserUrl)

  await page.route(`${origin}/**`, (route) => route.continue({
    url: route.request().url().replace(origin, new URL(reachableUrl).origin)
  }))
}

const test = base.extend({
  hubPage: async ({ page }, use) => {
    await use(createHubPage(page))
  },

  guidePage: async ({ page }, use) => {
    await use(createGuidePage(page))
  },

  bookmarkPage: async ({ page }, use) => {
    await use(createBookmarkPage(page))
  },

  uploadJourney: async ({ page }, use) => {
    await routeToUploader(page)
    await use(createUploadJourney(page))
  },

  // Every guide discover.setup.js found, read once per worker
  guides: [async ({}, use) => {
    await use(await readDiscoveredGuides())
  }, { scope: 'worker' }],

  // Search terms search must find, built from the guides found
  searchTerms: [async ({ guides }, use) => {
    await use(termsFromGuides(guides))
  }, { scope: 'worker' }],

  // The first guide found that has sections, with its first section
  knownGuide: async ({ guides }, use) => {
    const guide = guides.find((candidate) => candidate.sections.length > 0)

    if (!guide) {
      throw new Error('None of the guides discovered has any sections')
    }

    await use({ ...guide, section: guide.sections[0] })
  },

  // A guide with more than one page in the stepper format, whose first
  // page links to a next. Skips the test when the environment has none.
  multiPageGuide: async ({ guides }, use, testInfo) => {
    const guide = guides.find((candidate) => candidate.pageCount > 1)

    testInfo.skip(!guide, 'None of the guides discovered has more than one page')

    await use(guide)
  },

  // Puts the user's page width, guide format and guide information back
  // as they were, whatever the test changed
  savedReadingPreferences: async ({ context, knownGuide }, use) => {
    const page = await context.newPage()

    await page.goto(knownGuide.path)

    const preferences = await readReadingPreferences(page)

    await use(preferences)

    await saveReadingPreferences(page.request, preferences)
    await page.close()
  },

  // knownGuide, unpinned for the test, then pinned again if it was
  unpinnedGuide: async ({ context, knownGuide }, use) => {
    const page = await context.newPage()

    await page.goto(knownGuide.path)

    const wasPinned = await isPinned(page)

    await setPinned(page, knownGuide, false)
    await use(knownGuide)
    await setPinned(page, knownGuide, wasPinned)
    await page.close()
  },

  // A case ID the user doesn't have yet, whose bookmarks are removed
  // afterwards. Checked first, so teardown never removes a case it didn't make
  caseId: async ({ context }, use) => {
    const page = await context.newPage()
    let caseId

    do {
      caseId = `W${String(randomInt(0, 10_000_000)).padStart(7, '0')}`
    } while (await hasCase(page, caseId))

    await use(caseId)

    await removeCase(page, caseId)
    await page.close()
  }
})

export {
  expect,
  signedOut,
  test
}
