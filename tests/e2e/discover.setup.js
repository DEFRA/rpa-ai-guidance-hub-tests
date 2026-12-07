import { mkdir, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'

import { expect, test as setup } from '@playwright/test'

import {
  DISCOVERY_FILE,
  isTestGuide,
  normaliseText
} from './support/discovery.js'
import { createGuidePage } from './support/pages/guide-page.js'
import { createHubPage } from './support/pages/hub-page.js'

setup('finds the guides the environment has', async ({ page }) => {
  const hub = createHubPage(page)
  const guidePage = createGuidePage(page)

  await setup.step('lists every guide on the hub', async () => {
    await hub.goto()
    await expect(hub.heading).toHaveText('RPA Guidance hub')
  })

  // The hub opens filtered by scheme year
  await setup.step('clears the hub filters', async () => {
    await hub.clearFilters()
  })

  const links = await hub.guideLinks.evaluateAll((anchors) =>
    anchors.map((anchor) => ({
      path: anchor.getAttribute('href') ?? '',
      title: anchor.textContent ?? ''
    })))

  // The count heading and the links must agree, or discovery misses some
  await expect(hub.countHeading)
    .toHaveText(new RegExp(`^${links.length} guides?$`))

  const listed = links
    .map((link) => ({ path: link.path, title: normaliseText(link.title) }))
    .filter((link) => !isTestGuide(link.title))

  expect(listed.length, 'guides on the hub, not counting test guides')
    .toBeGreaterThan(0)

  const guides = []

  for (const link of listed) {
    await setup.step(`reads the sections of ${link.title}`, async () => {
      await page.goto(link.path)
      await expect(guidePage.title).toHaveText(link.title)

      const sections = await guidePage.contents
        .locator('a[data-guide-contents-section]')
        .evaluateAll((anchors) => anchors.map((anchor) => ({
          anchor: anchor.getAttribute('data-guide-contents-section') ?? '',
          heading: (anchor.textContent ?? '').replace(/\s+/g, ' ').trim()
        })))

      // Sub-headings are in the contents too; only top-level entries are
      // pages in the stepper format
      const pageCount = await guidePage.contents
        .locator('[data-guide-contents-page]')
        .count()

      guides.push({
        id: link.path.split('/').pop(),
        path: link.path,
        title: link.title,
        sections: sections.filter((section) =>
          section.anchor && section.heading),
        pageCount
      })
    })
  }

  await mkdir(dirname(DISCOVERY_FILE), { recursive: true })
  await writeFile(DISCOVERY_FILE, JSON.stringify(guides, null, 2))
})
