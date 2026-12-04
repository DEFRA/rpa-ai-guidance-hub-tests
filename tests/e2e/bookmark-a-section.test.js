import { expect, test } from './support/test.js'

test('bookmarking without a choice asks for one', async ({
  bookmarkPage,
  knownGuide,
  page
}) => {
  await bookmarkPage.goto(knownGuide, knownGuide.section.anchor)
  await bookmarkPage.submit()

  await expect(page).toHaveTitle(
    'Error: Bookmark this section to a case | RPA Guidance Hub'
  )
  await expect(bookmarkPage.errorSummary.getByRole('link', {
    name: 'Select if you are bookmarking to an existing or new case ID or ' +
      'SBI application number'
  })).toBeVisible()
})

test('bookmarking to a new case without an ID asks for one', async ({
  bookmarkPage,
  knownGuide
}) => {
  await bookmarkPage.goto(knownGuide, knownGuide.section.anchor)
  await bookmarkPage.bookmarkToNewCase('')

  await expect(bookmarkPage.errorSummary
    .getByRole('link', { name: 'Enter a case ID' })).toBeVisible()
  await expect(bookmarkPage.newCase).toBeChecked()
})

test('a case ID in the wrong format is refused', async ({
  bookmarkPage,
  knownGuide
}) => {
  await bookmarkPage.goto(knownGuide, knownGuide.section.anchor)
  await bookmarkPage.bookmarkToNewCase('12345')

  await expect(bookmarkPage.errorSummary.getByRole('link', {
    name: 'Case ID must be a letter followed by 7 numbers'
  })).toBeVisible()
  await expect(bookmarkPage.caseIdInput).toHaveValue('12345')
})

test('a section bookmarked to a new case is listed under that case', async ({
  bookmarkPage,
  caseId,
  hubPage,
  knownGuide,
  page
}) => {
  await bookmarkPage.goto(knownGuide, knownGuide.section.anchor)
  await bookmarkPage.bookmarkToNewCase(caseId)

  await expect(page).toHaveURL(new RegExp(`^[^?]*${knownGuide.path}\\?`))
  await expect(page.getByText(`bookmarked to case ID ${caseId}`))
    .toBeVisible()

  await page.getByRole('link', { name: 'View all guides for this case' })
    .click()

  await expect(hubPage.countHeading)
    .toHaveText(`1 bookmarked guide for Case: ${caseId}`)
  await expect(hubPage.guideLinks.filter({ hasText: knownGuide.title }))
    .toHaveCount(1)
})
