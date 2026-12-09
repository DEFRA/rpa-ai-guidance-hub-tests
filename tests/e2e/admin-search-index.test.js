import { expect, test } from './support/test.js'

// Rebuilding or deleting the index changes search for everyone using the
// environment, so these tests stop at each confirmation page

test('index management offers to rebuild or delete the index', async ({
  page
}) => {
  await page.goto('/admin/search-index')

  await expect(page).toHaveTitle('Index management | RPA Guidance Hub')
  await expect(page.getByRole('main')
    .getByRole('button', { name: 'Rebuild search index' }).last())
    .toHaveAttribute('href', '/admin/search-index/rebuild')
  await expect(page.getByRole('main')
    .getByRole('button', { name: 'Delete search index' }))
    .toHaveAttribute('href', '/admin/search-index/delete')
})

for (const action of ['rebuild', 'delete']) {
  test(`cancelling the ${action} returns to index management`, async ({
    page
  }) => {
    await page.goto(`/admin/search-index/${action}`)

    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      `Are you sure you want to ${action} the search index?`
    )

    await page.getByRole('link', { name: 'Cancel' }).click()

    await expect(page).toHaveURL('/admin/search-index')
    await expect(page.getByRole('heading', { level: 1 }))
      .toHaveText('Index management')
  })
}
