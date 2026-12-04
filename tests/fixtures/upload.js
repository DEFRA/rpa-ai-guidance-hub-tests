import { randomUUID } from 'node:crypto'
import { fileURLToPath } from 'node:url'

// Uploads go live at once and the UI has no delete, so every run adds a
// version to this one guide rather than making new ones
const JOURNEY_TEST_GUIDE_TITLE = 'JOURNEY TEST upload guide'

// A made-up guide, the same file the perf suite uploads
const mockGuidePath = fileURLToPath(
  new URL('../data/mock-guide.docx', import.meta.url)
)

/**
 * Answers for "The guide's details". The title carries a unique token, so
 * this run's version can be told apart from earlier ones.
 *
 * @param {object} [overrides] - Values to replace.
 * @returns {{ guideTitle: string, versionNumber: string }} The answers.
 */
function guideDetails (overrides = {}) {
  const token = randomUUID().slice(0, 8)

  return {
    guideTitle: `${JOURNEY_TEST_GUIDE_TITLE} ${token}`,
    // Two whole numbers, and higher every run
    versionNumber: `${Math.floor(Date.now() / 1000)}.0`,
    ...overrides
  }
}

/**
 * Answers for "Owner and purpose". Made up, with an example.com owner.
 *
 * @param {object} [overrides] - Values to replace.
 * @returns {{ owner: string, goal: string, requirements: string }} The
 *   answers.
 */
function guidePurpose (overrides = {}) {
  return {
    owner: 'journey-test@example.com',
    goal: 'Test record made by the Playwright journey tests. Ignore it.',
    requirements: 'None',
    ...overrides
  }
}

export {
  guideDetails,
  guidePurpose,
  JOURNEY_TEST_GUIDE_TITLE,
  mockGuidePath
}
