// @ts-check

/**
 * Reads and restores per-user state that tests change: reading preferences,
 * pins and case bookmarks. Every test signs in as the same user, so whatever
 * a test changes must be put back as it found it. Changes go through the
 * same form posts the pages make, so they work at any viewport.
 */

/**
 * @typedef {object} ReadingPreferences
 * @property {string} width - `standard`, `wide` or `full`.
 * @property {string} format - `traditional` or `stepper`.
 * @property {boolean} informationShown - Whether guide information is open.
 */

/**
 * Reads the reading preferences a guide page was rendered with.
 *
 * @param {import('@playwright/test').Page} page - A page showing a guide.
 * @returns {Promise<ReadingPreferences>} The preferences.
 */
async function readReadingPreferences (page) {
  const width = await page
    .locator('button[name="width"][aria-pressed="true"]')
    .getAttribute('value')
  const format = await page
    .locator('button[name="format"][aria-pressed="true"]')
    .getAttribute('value')
  const expanded = await page
    .locator('button[data-guide-info-toggle]')
    .getAttribute('aria-expanded')

  return {
    width: width ?? 'standard',
    format: format ?? 'traditional',
    informationShown: expanded === 'true'
  }
}

/**
 * Saves reading preferences as the guide page's forms would.
 *
 * @param {import('@playwright/test').APIRequestContext} request - Signed in.
 * @param {ReadingPreferences} preferences - The preferences to save.
 */
async function saveReadingPreferences (request, preferences) {
  const returnTo = '/hub'

  await request.post('/guides/reading-width', {
    form: { width: preferences.width, returnTo }
  })
  await request.post('/guides/format', {
    form: { format: preferences.format, returnTo }
  })
  await request.post('/guides/information', {
    form: { shown: String(preferences.informationShown), returnTo }
  })
}

/**
 * Whether a guide page shows its guide as pinned.
 *
 * @param {import('@playwright/test').Page} page - A page showing the guide.
 * @returns {Promise<boolean>} True when the guide is pinned.
 */
async function isPinned (page) {
  // The form's `pin` field is what its button would do: `false` unpins
  const action = await page
    .locator('form.app-pin-form input[name="pin"]')
    .getAttribute('value')

  return action === 'false'
}

/**
 * Pins or unpins a guide, unless it already is as wanted.
 *
 * @param {import('@playwright/test').Page} page - A signed-in page.
 * @param {{ id: string, path: string }} guide - The guide.
 * @param {boolean} pinned - Whether the guide should end up pinned.
 */
async function setPinned (page, guide, pinned) {
  await page.goto(guide.path)

  if (await isPinned(page) === pinned) {
    return
  }

  // The UI renders `position` only for a pinned guide; getAttribute would
  // wait for it on an unpinned one, so look for it first
  const positionInput = page
    .locator('form.app-pin-form input[name="position"]')
  const position = await positionInput.count() > 0
    ? await positionInput.getAttribute('value')
    : null

  await page.request.post('/pin-toggle', {
    form: {
      guideId: guide.id,
      pin: String(pinned),
      ...(position === null ? {} : { position }),
      returnTo: guide.path
    }
  })
}

/**
 * Removes every bookmark under a case, if the user has that case.
 *
 * @param {import('@playwright/test').Page} page - A signed-in page.
 * @param {string} caseId - The case ID, such as W1234567.
 */
async function removeCase (page, caseId) {
  await page.goto('/hub')

  // The side navigation names a case only by its key in its forms
  const key = page
    .locator(`li[data-reorder-label="Case ${caseId}"]`)
    .locator('input[name="key"]')
    .first()

  if (await key.count() === 0) {
    return
  }

  await page.request.post('/case-bookmarks/remove', {
    form: { key: await key.getAttribute('value') ?? '', returnTo: '/hub' }
  })
}

export {
  isPinned,
  readReadingPreferences,
  removeCase,
  saveReadingPreferences,
  setPinned
}
