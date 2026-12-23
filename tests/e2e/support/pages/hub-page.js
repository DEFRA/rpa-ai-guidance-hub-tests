// @ts-check

/**
 * Locators and actions for the hub (/hub) and its lists (/hub/pinned, …).
 *
 * @param {import('@playwright/test').Page} page
 */
function createHubPage (page) {
  const main = page.getByRole('main')
  // The results column has no landmark or label of its own
  const results = page.locator('#guide-results')
  // The side navigation has a search box of the same name
  const searchBox = main.getByRole('searchbox', { name: 'Search all guides' })

  return {
    heading: page.getByRole('heading', { level: 1 }),
    searchBox,
    countHeading: results.getByRole('heading', { level: 2 }).first(),
    guideLinks: results.getByRole('heading', { level: 3 }).getByRole('link'),
    // Search answers in a column of its own, also without a landmark
    searchResults: page.locator('#search-results'),
    sort: page.getByLabel('Sort by:'),
    sortButton: main.getByRole('button', { name: 'Sort', exact: true }),
    errorSummary: page.getByRole('alert'),

    /**
     * @param {string} [path] - The hub page, such as `/hub/pinned`.
     */
    async goto (path = '/hub') {
      await page.goto(path)
    },

    /**
     * Follows the filter panel's own "Clear filters" link, when the hub
     * shows one, so the list shows every guide.
     */
    async clearFilters () {
      await results.getByRole('heading', { level: 2 }).first().waitFor()

      const clear = page.getByRole('link', { name: 'Clear filters' })

      if (await clear.count() > 0) {
        await page.goto(await clear.getAttribute('href') ?? '/hub')
      }
    },

    /**
     * @param {string} term - What to search for.
     */
    async search (term) {
      await searchBox.fill(term)
      await searchBox.press('Enter')
    }
  }
}

export { createHubPage }
