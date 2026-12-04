// @ts-check

/**
 * Locators and actions for bookmarking a section to a case
 * (/guides/{id}/bookmark?section={anchor}).
 *
 * @param {import('@playwright/test').Page} page
 */
function createBookmarkPage (page) {
  const newCase = page.getByRole('radio', { name: 'New case' })
  const caseIdInput = page.getByRole('textbox', { name: 'Case ID' })
  const submitButton = page.getByRole('button', { name: 'Bookmark section' })

  return {
    newCase,
    caseIdInput,
    errorSummary: page.getByRole('alert'),

    /**
     * @param {{ id: string }} guide - The guide.
     * @param {string} anchor - The section's anchor.
     */
    async goto (guide, anchor) {
      const section = encodeURIComponent(anchor)

      await page.goto(`/guides/${guide.id}/bookmark?section=${section}`)
    },

    async submit () {
      await submitButton.click()
    },

    /**
     * @param {string} caseId - The case ID to type, as entered.
     */
    async bookmarkToNewCase (caseId) {
      await newCase.check()
      await caseIdInput.fill(caseId)
      await submitButton.click()
    }
  }
}

export { createBookmarkPage }
