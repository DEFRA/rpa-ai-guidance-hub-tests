import {
  findAccessibilityViolations,
  findErrorStateProblems
} from '../../helpers/accessibility.js'
import { tooLongSearch } from '../../fixtures/search-terms.js'
import { expect, test } from '../support/test.js'

/**
 * Checks a page showing errors: the GOV.UK error pattern first, before
 * anything moves focus off the summary, then axe.
 *
 * @param {import('@playwright/test').Page} page - The page to check.
 */
async function checkErrorState (page) {
  await expect(page.getByRole('alert')).toContainText('There is a problem')

  expect.soft(await findErrorStateProblems(page), 'error state').toEqual([])
  expect.soft(await findAccessibilityViolations(page), 'axe').toEqual([])
}

test('a hub search that is too long shows an accessible error', async ({
  page
}) => {
  await page.goto(`/hub?q=${tooLongSearch()}`)

  await checkErrorState(page)
})

test('bookmarking with no choice shows an accessible error', async ({
  bookmarkPage,
  knownGuide,
  page
}) => {
  await bookmarkPage.goto(knownGuide, knownGuide.section.anchor)
  await bookmarkPage.submit()

  await checkErrorState(page)
})

test('bookmarking to a case with no ID shows an accessible error', async ({
  bookmarkPage,
  knownGuide,
  page
}) => {
  await bookmarkPage.goto(knownGuide, knownGuide.section.anchor)
  await bookmarkPage.bookmarkToNewCase('')

  await checkErrorState(page)
})

test('a case ID in the wrong format shows an accessible error', async ({
  bookmarkPage,
  knownGuide,
  page
}) => {
  await bookmarkPage.goto(knownGuide, knownGuide.section.anchor)
  await bookmarkPage.bookmarkToNewCase('12345')

  await checkErrorState(page)
})
