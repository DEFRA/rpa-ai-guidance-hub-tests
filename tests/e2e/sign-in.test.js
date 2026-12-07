import { signIn } from './support/sign-in.js'
import { expect, signedOut, test } from './support/test.js'

// Each test signs in afresh: signing out ends the session server-side, so it
// must not be the session every other test shares
test.use({ storageState: signedOut })

// A trace would record the sign-in secret header and publish it in the report
test.use({ trace: 'off' })

test('signing in redirects to the hub', async ({ hubPage, page }) => {
  const response = await signIn(page)

  expect(response.status()).toBe(302)

  await page.goto(response.headers().location)

  await expect(page).toHaveURL('/hub')
  await expect(hubPage.heading).toHaveText('RPA Guidance hub')
})

test('signing out returns to the home page and ends the session', async ({
  hubPage,
  page
}) => {
  await signIn(page)
  await hubPage.goto()

  await page.getByRole('link', { name: 'Sign out' }).click()

  await expect(page).toHaveURL('/')
  await expect(page.getByRole('heading', { level: 1 }))
    .toHaveText('Guidance hub')

  await page.goto('/hub')

  await expect(page).toHaveURL('/')
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible()
})

test('visiting the hub without signing in redirects to the home page', {
  tag: '@signed-out'
}, async ({ page }) => {
  await page.goto('/hub')

  await expect(page).toHaveURL('/')
  await expect(page.getByRole('button', { name: 'Sign in' }))
    .toHaveAttribute('href', '/login')
})
