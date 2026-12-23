import { findAccessibilityViolations } from '../helpers/accessibility.js'
import {
  guideDetails,
  guidePurpose,
  mockGuidePath
} from '../fixtures/upload.js'
import { expect, test } from './support/test.js'

// The scan and the conversion each poll for up to 2 minutes
const PROCESSING_TIMEOUT = 120_000

// A retry would publish another version of the guide, so a run adds one only
test.describe.configure({ retries: 0 })

test('an editor uploads a version of the journey test guide and converts it', {
  tag: '@upload'
}, async ({ page, uploadJourney }) => {
  test.setTimeout(6 * 60_000)

  const details = guideDetails()
  const purpose = guidePurpose()

  await test.step('uploads the document', async () => {
    await uploadJourney.goto()
    await expect(page.getByRole('heading', { level: 1 }))
      .toHaveText('Upload guidance')
    expect.soft(await findAccessibilityViolations(page), 'axe').toEqual([])

    await uploadJourney.uploadDocument(mockGuidePath)
  })

  await test.step('waits for the scan to finish', async () => {
    await uploadJourney.scannedLink.click({ timeout: PROCESSING_TIMEOUT })

    await expect(page).toHaveURL(/\/upload-guide\/new-or-update$/)
  })

  await test.step('chooses the guide the document updates', async () => {
    await uploadJourney.continueButton.click()

    await expect(uploadJourney.errorSummary.getByRole('link', {
      name: 'Select whether this is a new guide or a new version of one'
    })).toBeVisible()
    expect.soft(await findAccessibilityViolations(page), 'axe').toEqual([])

    await uploadJourney.chooseJourneyTestGuide()
  })

  await test.step('answers the guide\'s details', async () => {
    await expect(page).toHaveURL(/\/upload-guide\/metadata$/)

    await uploadJourney.clearDetails()
    await uploadJourney.continueButton.click()

    await expect(uploadJourney.errorSummary.getByRole('link', {
      name: 'Enter the guidance title'
    })).toBeVisible()
    await expect(uploadJourney.errorSummary.getByRole('link', {
      name: 'Enter the version number'
    })).toBeVisible()
    expect.soft(await findAccessibilityViolations(page), 'axe').toEqual([])

    await uploadJourney.answerDetails(details)
  })

  await test.step('answers the owner and purpose', async () => {
    await expect(page).toHaveURL(/\/upload-guide\/metadata\/purpose$/)

    await uploadJourney.clearPurpose()
    await uploadJourney.continueButton.click()

    await expect(uploadJourney.errorSummary.getByRole('link', {
      name: 'Enter an email address'
    })).toBeVisible()
    await expect(uploadJourney.errorSummary.getByRole('link', {
      name: 'Enter what this guidance aims to achieve'
    })).toBeVisible()
    expect.soft(await findAccessibilityViolations(page), 'axe').toEqual([])

    await uploadJourney.answerPurpose(purpose)
  })

  await test.step('checks the answers and converts', async () => {
    await expect(page.getByRole('heading', { level: 1 }))
      .toHaveText('Check the details before you convert')
    await expect(page.getByRole('main')).toContainText(details.guideTitle)
    await expect(page.getByRole('main')).toContainText(purpose.owner)
    expect.soft(await findAccessibilityViolations(page), 'axe').toEqual([])

    await page.getByRole('button', { name: 'Convert document' }).click()
  })

  await test.step('sees the guidance converted', async () => {
    await uploadJourney.convertedLink.click({ timeout: PROCESSING_TIMEOUT })

    await expect(page).toHaveURL(/\/upload-guide\/converted$/)
    await expect(page.getByRole('heading', { level: 1 }))
      .toContainText('Guidance converted')
    await expect(page.getByRole('main')).toContainText(details.guideTitle)
  })
})
