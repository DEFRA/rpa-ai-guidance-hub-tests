// @ts-check

/**
 * Locators and actions for a guide (/guides/{id}).
 *
 * @param {import('@playwright/test').Page} page
 */
function createGuidePage (page) {
  const widthGroup = page.getByRole('group', { name: 'Page width' })
  const formatGroup = page.getByRole('group', { name: 'Guide format' })
  const searchBox = page.getByRole('searchbox', { name: 'Search this guide' })

  return {
    title: page.getByRole('heading', { level: 1 }),
    contents: page.getByRole('navigation', { name: 'Contents' }),
    searchBox,
    pinButton: page.getByRole('button', { name: 'Pin guide', exact: true }),
    unpinButton: page.getByRole('button', { name: 'Unpin guide', exact: true }),
    informationToggle: page.getByRole('button', { name: 'Guide information' }),
    // The stepper format's link to the guide's next page
    nextPage: page.getByRole('link', { name: /Next page/ }),

    /**
     * @param {'Standard'|'Wide'|'Full width'} name - The width's button.
     * @returns {import('@playwright/test').Locator} The button.
     */
    widthOption (name) {
      return widthGroup.getByRole('button', { name, exact: true })
    },

    /**
     * @param {'Traditional'|'Stepper'} name - The format's button.
     * @returns {import('@playwright/test').Locator} The button.
     */
    formatOption (name) {
      return formatGroup.getByRole('button', { name, exact: true })
    },

    /**
     * @param {{ path: string }} guide - The guide to open.
     * @param {Record<string, string>} [query] - Query string values.
     */
    async goto (guide, query = {}) {
      const search = new URLSearchParams(query).toString()

      await page.goto(search ? `${guide.path}?${search}` : guide.path)
    },

    /**
     * @param {string} term - What to search the guide for.
     */
    async search (term) {
      await searchBox.fill(term)
      await searchBox.press('Enter')
    }
  }
}

export { createGuidePage }
