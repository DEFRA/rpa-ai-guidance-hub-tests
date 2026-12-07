import { randomUUID } from 'node:crypto'

import { headingTermFor } from './support/discovery.js'
import { saveReadingPreferences } from './support/state.js'
import { expect, test } from './support/test.js'

test('a guide is titled and headed with its title from the hub', async ({
  guidePage,
  knownGuide,
  page
}) => {
  await guidePage.goto(knownGuide)

  await expect(page).toHaveTitle(`${knownGuide.title} | RPA Guidance Hub`)
  await expect(guidePage.title).toHaveText(knownGuide.title)
})

test('a section link opens the guide at that section', async ({
  guidePage,
  knownGuide,
  page
}) => {
  await guidePage.goto(knownGuide, { section: knownGuide.section.anchor })

  await expect(page.locator(`[id="${knownGuide.section.anchor}"]`))
    .toBeVisible()
  await expect(guidePage.contents
    .getByRole('link', { name: knownGuide.section.heading }))
    .toHaveAttribute('aria-current', /page|location/)
})

test('searching a guide titles it with the matches', async ({
  guidePage,
  knownGuide,
  page
}) => {
  const term = headingTermFor(knownGuide)

  await guidePage.goto(knownGuide)
  await guidePage.search(term)

  await expect(page).toHaveURL(/[?&]q=/)
  await expect(page).toHaveTitle(new RegExp(
    `^\\d+ match(es)? in \\d+ sections? – ${RegExp.escape(knownGuide.title)}`
  ))
  await expect(page.getByRole('link', { name: 'Clear search' })).toBeVisible()
})

test('searching a guide for a missing word says there are no matches', async ({
  guidePage,
  knownGuide,
  page
}) => {
  await guidePage.goto(knownGuide)
  await guidePage.search('zzqxv')

  await expect(page).toHaveTitle(
    `No matches for zzqxv – ${knownGuide.title} | RPA Guidance Hub`
  )
})

test.describe('when the reading preferences are restored afterwards', () => {
  test('a chosen page width is kept after a reload', async ({
    guidePage,
    knownGuide,
    page,
    savedReadingPreferences
  }) => {
    await guidePage.goto(knownGuide)

    await guidePage.widthOption('Wide').click()
    await page.reload()

    await expect(guidePage.widthOption('Wide'))
      .toHaveAttribute('aria-pressed', 'true')
    await expect(guidePage.widthOption('Standard'))
      .toHaveAttribute('aria-pressed', 'false')
  })

  test('the stepper format shows the guide a page at a time', async ({
    guidePage,
    multiPageGuide,
    page,
    savedReadingPreferences
  }) => {
    await guidePage.goto(multiPageGuide)

    await guidePage.formatOption('Stepper').click()

    await expect(guidePage.formatOption('Stepper'))
      .toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByRole('link', { name: /Next page/ }).or(
      page.getByRole('button', { name: /Next page/ })
    ).first()).toBeVisible()
  })

  test('the traditional format shows no page navigation', async ({
    guidePage,
    knownGuide,
    page,
    savedReadingPreferences
  }) => {
    await guidePage.goto(knownGuide)

    await guidePage.formatOption('Traditional').click()

    await expect(guidePage.formatOption('Traditional'))
      .toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByRole('link', { name: /Next page/ })).toHaveCount(0)
  })

  test('guide information shows the guide\'s details', async ({
    guidePage,
    knownGuide,
    page,
    savedReadingPreferences
  }) => {
    // Start closed, whatever the user left it as; the fixture restores it
    await saveReadingPreferences(page.request, {
      ...savedReadingPreferences,
      informationShown: false
    })
    await guidePage.goto(knownGuide)
    await expect(guidePage.informationToggle)
      .toHaveAttribute('aria-expanded', 'false')

    await guidePage.informationToggle.click()

    await expect(guidePage.informationToggle)
      .toHaveAttribute('aria-expanded', 'true')
    await expect(page.getByText('Last modified date', { exact: true }))
      .toBeVisible()
    await expect(page.getByText('Owner email', { exact: true }))
      .toBeVisible()
  })
})

test('a guide that does not exist shows page not found', async ({ page }) => {
  const response = await page.goto(`/guides/${randomUUID()}`)

  expect(response?.status()).toBe(404)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('404')
  await expect(page.getByRole('main').getByText('Page not found'))
    .toBeVisible()
})

test('a guide address that is not an id shows page not found', async ({
  page
}) => {
  const response = await page.goto('/guides/not-a-guide')

  expect(response?.status()).toBe(404)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('404')
})
