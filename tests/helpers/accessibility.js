import { AxeBuilder } from '@axe-core/playwright'

const wcag22AaTags = [
  'wcag2a',
  'wcag2aa',
  'wcag21a',
  'wcag21aa',
  'wcag22aa'
]

/**
 * Runs axe-core against the current page for the WCAG 2.2 AA rules.
 *
 * @param {import('@playwright/test').Page} page - The page to scan.
 * @returns {Promise<import('axe-core').Result[]>} The violations axe found.
 */
async function findAccessibilityViolations (page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(wcag22AaTags)
    .analyze()

  return violations
}

export {
  findAccessibilityViolations
}
