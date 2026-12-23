import { expect, test } from './support/test.js'

test('the count heading matches the guides listed', async ({ hubPage }) => {
  await hubPage.goto()
  await expect(hubPage.guideLinks.first()).toBeVisible()

  const listed = await hubPage.guideLinks.count()

  await expect(hubPage.countHeading).toHaveText(new RegExp(`^${listed} guides?$`))
})

test('choosing an audience filters the list and shows a filter tag', async ({
  hubPage,
  page
}) => {
  await hubPage.goto()

  const audiences = page.getByRole('group', { name: 'Who it\'s for' })

  // The group folds into a <details>; its summary has no role to find it by
  await page.locator('summary', { hasText: 'Who it\'s for' }).click()
  await audiences.getByRole('checkbox').first().check()
  await page.getByRole('button', { name: 'Apply' }).click()

  await expect(page).toHaveURL(/[?&]audience=/)
  await expect(page.getByRole('link', { name: /Remove filter/ }))
    .not.toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Clear filters' }))
    .toBeVisible()
})

test('sorting by oldest updated is kept in the address and the select', async ({
  hubPage,
  page
}) => {
  await hubPage.goto()

  await hubPage.sort.selectOption({ label: 'Oldest updated' })
  await hubPage.sortButton.click()

  await expect(page).toHaveURL(/[?&]sort=updated-oldest/)
  await expect(hubPage.sort).toHaveValue('updated-oldest')
})
