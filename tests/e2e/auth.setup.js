import { expect, test as setup } from '@playwright/test'

import { AUTH_FILE, signIn } from './support/sign-in.js'

setup('signs in and saves the session', async ({ page }) => {
  const response = await signIn(page)

  expect(response.status()).toBe(302)
  expect(response.headers().location).toMatch(/^(https?:\/\/[^/]+)?\/hub$/)

  // A failed sign-in still answers 200 on `/`, so check the hub itself
  await page.goto('/hub')
  await expect(page.getByRole('heading', { level: 1 }))
    .toHaveText('RPA Guidance hub')

  await page.context().storageState({ path: AUTH_FILE })
})
