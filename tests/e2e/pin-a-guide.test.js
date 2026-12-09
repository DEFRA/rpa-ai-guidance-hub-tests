import { expect, test } from './support/test.js'

test('a pinned guide is listed under pinned guides', async ({
  guidePage,
  hubPage,
  unpinnedGuide
}) => {
  await guidePage.goto(unpinnedGuide)
  await guidePage.pinButton.click()

  await expect(guidePage.unpinButton).toBeVisible()

  await hubPage.goto('/hub/pinned')

  await expect(hubPage.guideLinks
    .filter({ hasText: unpinnedGuide.title })).toHaveCount(1)
})

test('unpinning a guide takes it off pinned guides', async ({
  guidePage,
  hubPage,
  unpinnedGuide
}) => {
  await guidePage.goto(unpinnedGuide)
  await guidePage.pinButton.click()
  await guidePage.unpinButton.click()

  await expect(guidePage.pinButton).toBeVisible()

  await hubPage.goto('/hub/pinned')

  await expect(hubPage.countHeading).toHaveText(/^\d+ pins?$/)
  await expect(hubPage.guideLinks
    .filter({ hasText: unpinnedGuide.title })).toHaveCount(0)
})
