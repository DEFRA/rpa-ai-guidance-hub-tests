import { expect, signedOut, test } from './support/test.js'

// The analytics question only shows when the UI has a Google Tag Manager
// container, which it doesn't locally, so only the cookie table is tested
test.use({ storageState: signedOut })

test('the cookies page lists the sign-in cookie', {
  tag: '@signed-out'
}, async ({ page }) => {
  await page.goto('/cookies')

  await expect(page).toHaveTitle('Cookies | RPA Guidance Hub')
  await expect(page.getByRole('row').filter({ hasText: 'userSessionCookie' }))
    .toContainText('Keeps you signed in')
})
