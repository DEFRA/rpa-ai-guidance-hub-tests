import { expect, test } from './support/test.js'

test('an unknown address shows page not found', async ({ page }) => {
  const response = await page.goto('/no-such-page')

  expect(response?.status()).toBe(404)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('404')
  await expect(page.getByRole('main').getByText('Page not found'))
    .toBeVisible()
})

test('an unknown hub list shows page not found', async ({ page }) => {
  const response = await page.goto('/hub/no-such-list')

  expect(response?.status()).toBe(404)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('404')
})
