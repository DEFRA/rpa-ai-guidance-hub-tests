import { findAccessibilityViolations } from '../helpers/accessibility.js'
import { expect, signedOut, test } from './support/test.js'

test.use({ storageState: signedOut })

test.beforeEach(async ({ page }) => {
  await page.goto('/')
})

test('the home page is titled after the service', {
  tag: '@signed-out'
}, async ({ page }) => {
  await expect(page).toHaveTitle('Home | RPA Guidance Hub')
})

test('the home page heading is Guidance hub', {
  tag: '@signed-out'
}, async ({ page }) => {
  await expect(page.getByRole('heading', { level: 1 }))
    .toHaveText('Guidance hub')
})

test('the sign in button links to the login route', {
  tag: '@signed-out'
}, async ({ page }) => {
  // Not followed: /login hands off to the identity provider
  await expect(page.getByRole('button', { name: 'Sign in' }))
    .toHaveAttribute('href', '/login')
})

test('the home page has no WCAG 2.2 AA violations', {
  tag: '@signed-out'
}, async ({ page }) => {
  const violations = await findAccessibilityViolations(page)

  // toEqual, not toHaveLength, so a failure prints each violation
  expect(violations).toEqual([])
})
