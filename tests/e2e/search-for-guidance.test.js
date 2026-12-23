import { noResultTerms, tooLongSearch } from '../fixtures/search-terms.js'
import { headingTermFor } from './support/discovery.js'
import { expect, test } from './support/test.js'

test('searching for each guide\'s title lists that guide', async ({
  hubPage,
  page,
  searchTerms
}) => {
  const titles = searchTerms.filter((entry) => entry.kind === 'title')

  for (const { term, guideId } of titles) {
    await test.step(`searches for ‘${term}’`, async () => {
      await hubPage.goto(`/hub?q=${encodeURIComponent(term)}`)

      await expect(hubPage.searchResults).toBeVisible()
      await expect(hubPage.searchResults
        .locator(`a[href^="/guides/${guideId}"]`).first()).toBeVisible()
      await expect(page)
        .toHaveTitle(`Search results for ‘${term}’ | RPA Guidance Hub`)
    })
  }
})

test('searching for a heading from a guide finds at least one guide', async ({
  hubPage,
  searchTerms
}) => {
  const { term } = searchTerms.find((entry) => entry.kind === 'heading')

  await hubPage.goto()
  await hubPage.search(term)

  await expect(hubPage.searchResults.getByRole('heading', { level: 2 }))
    .toHaveText(/^[1-9]\d* guides?$/)
  await expect(hubPage.searchResults.locator('a[href^="/guides/"]').first())
    .toBeVisible()
})

test('a search with no matches says so', async ({ hubPage }) => {
  const [term] = noResultTerms

  await hubPage.goto()
  await hubPage.search(term)

  await expect(hubPage.searchResults
    .getByRole('heading', { name: `There are no guides with ‘${term}’` }))
    .toBeVisible()
  await expect(hubPage.searchResults
    .getByRole('link', { name: 'browse all guides' })).toBeVisible()
})

test('a search over 500 characters shows an error', async ({
  hubPage,
  page
}) => {
  await hubPage.goto(`/hub?q=${tooLongSearch()}`)

  await expect(page).toHaveTitle('Error: RPA Guidance Hub | RPA Guidance Hub')
  await expect(hubPage.errorSummary).toContainText('There is a problem')
  await expect(hubPage.errorSummary)
    .toContainText('Search must be 500 characters or fewer')
})

test('clearing a search returns to the full list', async ({
  hubPage,
  page
}) => {
  await hubPage.goto(`/hub?q=${noResultTerms[0]}`)
  await expect(hubPage.searchResults).toBeVisible()

  await hubPage.searchResults.getByRole('link', { name: 'Clear search' })
    .click()

  await expect(page).toHaveURL('/hub')
  await expect(hubPage.guideLinks.first()).toBeVisible()
  await expect(hubPage.searchResults).toHaveCount(0)
})

test('opening a result titles the guide with what the search found', async ({
  hubPage,
  knownGuide,
  page
}) => {
  // A heading, not the title: the guide's own search looks only in its
  // sections, which need not repeat the title
  const term = headingTermFor(knownGuide)

  await hubPage.goto(`/hub?q=${encodeURIComponent(term)}`)
  await hubPage.searchResults
    .locator(`a[href^="${knownGuide.path}"]`).first().click()

  await expect(page).toHaveURL(new RegExp(`^[^?]*${knownGuide.path}\\?`))
  await expect(page).toHaveTitle(new RegExp(
    `^\\d+ match(es)? in \\d+ sections? – ${RegExp.escape(knownGuide.title)
    } \\| RPA Guidance Hub$`
  ))
})
