// @ts-check
import { JOURNEY_TEST_GUIDE_TITLE } from '../../../fixtures/upload.js'

const UPLOAD = '/create-guidance/upload-guide'

/**
 * Checks the first option a group offers. Reference data (schemes, systems,
 * audiences) differs between environments, so it is read from the page.
 *
 * @param {import('@playwright/test').Page} page
 * @param {string} groupName - The fieldset's legend.
 */
async function checkFirstOption (page, groupName) {
  await page.getByRole('group', { name: groupName })
    .getByRole('checkbox', { disabled: false })
    .first()
    .check()
}

/**
 * Locators and actions for uploading guidance, /create-guidance/upload-guide
 * and the steps after it.
 *
 * @param {import('@playwright/test').Page} page
 */
function createUploadJourney (page) {
  const continueButton = page.getByRole('button', { name: 'Continue' })
  const guideTitle = page.getByLabel('Guidance title')
  const versionNumber = page.getByLabel('Version number')
  const owner = page.getByLabel('Owner email')
  const goal = page.getByLabel('What is the purpose of this guidance?')
  const requirements = page.getByLabel('Required knowledge and training')

  return {
    continueButton,
    // The progress pages say when they are done, and wait to be moved on
    scannedLink: page.getByRole('link', {
      name: 'Continue to the guide\'s details'
    }),
    convertedLink: page.getByRole('link', { name: 'Continue', exact: true }),
    guideTitle,
    versionNumber,
    owner,
    goal,
    requirements,
    errorSummary: page.getByRole('alert'),

    async goto () {
      await page.goto(UPLOAD)
    },

    /**
     * @param {string} filePath - The .docx to upload.
     */
    async uploadDocument (filePath) {
      // GOV.UK Frontend swaps the file input for a button that opens the
      // file chooser, so choose the file the way a user does
      const fileChooser = page.waitForEvent('filechooser')

      await page.getByRole('button', { name: 'Upload a file' }).click()
      await (await fileChooser).setFiles(filePath)
      await page.getByRole('button', { name: 'Upload', exact: true }).click()
    },

    /**
     * Chooses to update the journey test guide, found with the page's own
     * title search, or to make it the first time there is none.
     *
     * @returns {Promise<'update'|'new'>} Which was chosen.
     */
    async chooseJourneyTestGuide () {
      await page.getByRole('radio', { name: 'Update an existing guide' })
        .check()
      await page.getByLabel('Search for a guide by its title')
        .fill(JOURNEY_TEST_GUIDE_TITLE)
      // The side nav has a Search button of its own, so look in the question
      await page.getByRole('group', { name: /^Is this a new guide/ })
        .getByRole('button', { name: 'Search', exact: true }).click()

      const existing = page.getByRole('radio', {
        name: new RegExp(`^${RegExp.escape(JOURNEY_TEST_GUIDE_TITLE)}`)
      })

      // Settles on the search's answer, whichever it is
      await page.getByText(/Guides like|No guides found/).first().waitFor()

      if (await existing.count() === 0) {
        await page.getByRole('radio', { name: 'New guide' }).check()
        await continueButton.click()

        return 'new'
      }

      await existing.first().check()
      await continueButton.click()

      return 'update'
    },

    /**
     * Empties the details a new version starts with from the old one.
     */
    async clearDetails () {
      await guideTitle.clear()
      await versionNumber.clear()
    },

    /**
     * @param {{ guideTitle: string, versionNumber: string }} details
     */
    async answerDetails (details) {
      await guideTitle.fill(details.guideTitle)
      await versionNumber.fill(details.versionNumber)
      await checkFirstOption(page,
        'Which scheme does this guidance relate to?')
      await continueButton.click()
    },

    async clearPurpose () {
      await owner.clear()
      await goal.clear()
      await requirements.clear()
    },

    /**
     * @param {{ owner: string, goal: string, requirements: string }} purpose
     */
    async answerPurpose (purpose) {
      await owner.fill(purpose.owner)
      await goal.fill(purpose.goal)
      await requirements.fill(purpose.requirements)
      await checkFirstOption(page, 'What systems will you use?')
      await checkFirstOption(page, 'Who is this guidance for?')
      await continueButton.click()
    }
  }
}

export { createUploadJourney }
