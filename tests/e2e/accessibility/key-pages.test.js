import {
  findAccessibilityViolations,
  findFocusIndicatorGaps,
  findHeadingProblems,
  findReflowOverflow,
  findSmallTargets
} from '../../helpers/accessibility.js'
import { noResultTerms } from '../../fixtures/search-terms.js'
import { headingTermFor } from '../support/discovery.js'
import { expect, signedOut, test } from '../support/test.js'

// Each page's address, from the guide the run found
const signedInPages = [
  { name: 'the hub', path: () => '/hub' },
  {
    name: 'hub search results',
    path: (guide) =>
      `/hub?q=${encodeURIComponent(headingTermFor(guide))}`
  },
  {
    name: 'a hub search with no results',
    path: () => `/hub?q=${noResultTerms[0]}`
  },
  { name: 'pinned guides', path: () => '/hub/pinned' },
  { name: 'recently opened guides', path: () => '/hub/recently-opened' },
  { name: 'bookmarked guides', path: () => '/hub/bookmarked-guides' },
  { name: 'a guide', path: (guide) => guide.path },
  {
    name: 'a guide searched for a word',
    path: (guide) =>
      `${guide.path}?q=${encodeURIComponent(headingTermFor(guide))}`
  },
  {
    name: 'bookmarking a section',
    path: (guide) =>
      `/guides/${guide.id}/bookmark?section=${guide.section.anchor}`
  },
  { name: 'cookies', path: () => '/cookies' },
  { name: 'index management', path: () => '/admin/search-index' },
  { name: 'page not found', path: () => '/no-such-page' }
]

/**
 * Runs every automated check on the page as it stands. Soft, so one run
 * reports every kind of failure; headings and axe go first, before tabbing
 * moves focus and the reflow check resizes the window.
 *
 * @param {import('@playwright/test').Page} page - The page to check.
 * @param {import('@playwright/test').TestInfo} testInfo - For annotations.
 */
async function checkPage (page, testInfo) {
  expect.soft(await findHeadingProblems(page), 'headings').toEqual([])
  expect.soft(await findAccessibilityViolations(page), 'axe').toEqual([])
  expect.soft(await findFocusIndicatorGaps(page), 'focus indicators')
    .toEqual([])
  expect.soft(await findReflowOverflow(page), 'reflow at 320px').toEqual([])

  // Exempt in a sentence or with space around, so a person must decide
  for (const target of await findSmallTargets(page)) {
    testInfo.annotations.push({ type: 'small target', description: target })
  }
}

for (const { name, path } of signedInPages) {
  test(`${name} passes the automated accessibility checks`, async ({
    knownGuide,
    page
  }, testInfo) => {
    await page.goto(path(knownGuide))
    await expect(page).toHaveTitle(/ \| RPA Guidance Hub$/)

    await checkPage(page, testInfo)
  })
}

test.describe('when not signed in', () => {
  test.use({ storageState: signedOut })

  test('the home page passes the automated accessibility checks', {
    tag: '@signed-out'
  }, async ({ page }, testInfo) => {
    await page.goto('/')
    await expect(page).toHaveTitle('Home | RPA Guidance Hub')

    await checkPage(page, testInfo)
  })
})
