import { expect, test } from './support/test.js'

test('an opened guide is listed first under recently opened', async ({
  guidePage,
  hubPage,
  knownGuide
}) => {
  await guidePage.goto(knownGuide)
  await expect(guidePage.title).toHaveText(knownGuide.title)

  await hubPage.goto('/hub/recently-opened')

  await expect(hubPage.countHeading)
    .toHaveText(/^\d+ recently opened guides?$/)
  await expect(hubPage.guideLinks.first()).toHaveText(knownGuide.title)
})
