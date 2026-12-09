// @ts-check
import { AxeBuilder } from '@axe-core/playwright'

// Checks beyond axe come from the team's accessibility-checks skill, with
// the same thresholds, so a Playwright run and the skill's report agree.

const wcag22AaTags = [
  'wcag2a',
  'wcag2aa',
  'wcag21a',
  'wcag21aa',
  'wcag22aa'
]

// WCAG 2.2 reflow (1.4.10) is judged at 320 CSS pixels wide
const NARROW_VIEWPORT = { width: 320, height: 640 }

// WCAG 2.2 target size, minimum (2.5.8)
const MIN_TARGET_SIZE = 24

// Enough for the hub listing every guide; a page with more fails the focus
// check rather than passing on the stops it reached
const MAX_TAB_STOPS = 250

// GOV.UK Frontend's focus colour, used as a background on focused links
const GOVUK_FOCUS_BACKGROUND = 'rgb(255, 221, 0)'

/**
 * axe findings to ignore. Each one is caused by GOV.UK Frontend's own
 * JavaScript on a component the hub uses unchanged, so the hub cannot fix it.
 * Each covers one rule on one component only: the rule still fails anywhere
 * else. Check each by hand with a screen reader, as axe no longer will.
 * Remove an entry once GOV.UK Frontend fixes it.
 *
 * @type {{ rule: string, selector: string, reason: string }[]}
 */
const GOVUK_FRONTEND_EXCLUSIONS = [
  {
    rule: 'aria-allowed-attr',
    selector: '.govuk-radios__input[aria-controls]',
    reason: 'GOV.UK Frontend radios set aria-expanded on a radio that ' +
      'reveals conditional content (govuk-frontend 6.6.0, radios.mjs)'
  },
  {
    rule: 'label-content-name-mismatch',
    selector: '.govuk-file-upload-button',
    reason: 'GOV.UK Frontend file upload names its button with ' +
      'aria-labelledby of the label, a comma and the button itself ' +
      '(govuk-frontend 6.6.0, file-upload.mjs)'
  }
]

/**
 * @typedef {object} TabStop
 * @property {string} description - Its tag and accessible text.
 * @property {boolean} focusVisible - Whether a focus style shows that it
 *   doesn't show without focus.
 * @property {boolean} inline - Whether it sits inline in text.
 * @property {number} width - Its width in CSS pixels.
 * @property {number} height - Its height in CSS pixels.
 */

/**
 * Runs axe-core against the current page for the WCAG 2.2 AA rules, leaving
 * out the GOV.UK Frontend findings listed in GOVUK_FRONTEND_EXCLUSIONS.
 *
 * @param {import('@playwright/test').Page} page - The page to scan.
 * @returns {Promise<import('axe-core').Result[]>} The violations axe found.
 */
async function findAccessibilityViolations (page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(wcag22AaTags)
    .analyze()

  // For each excluded rule, the targets that match its selector. A target
  // inside a frame or shadow root is an array: never excluded, so it fails
  const excludedTargets = await page.evaluate((checks) => checks.map(
    ({ selector, targets }) => targets.filter((target) =>
      document.querySelector(target)?.matches(selector) ?? false)
  ), GOVUK_FRONTEND_EXCLUSIONS.map(({ rule, selector }) => ({
    selector,
    targets: violations
      .filter((violation) => violation.id === rule)
      .flatMap((violation) => violation.nodes)
      .map((node) => node.target)
      .filter((target) => target.length === 1)
      .map((target) => String(target[0]))
  })))

  const isExcluded = (rule, node) => GOVUK_FRONTEND_EXCLUSIONS.some(
    (exclusion, i) => exclusion.rule === rule && node.target.length === 1 &&
      excludedTargets[i].includes(String(node.target[0])))

  return violations
    .map((violation) => ({
      ...violation,
      nodes: violation.nodes.filter((node) => !isExcluded(violation.id, node))
    }))
    .filter((violation) => violation.nodes.length > 0)
}

/**
 * Finds heading problems: anything but one h1, and skipped levels.
 *
 * @param {import('@playwright/test').Page} page - The page to check.
 * @returns {Promise<string[]>} One description per problem.
 */
async function findHeadingProblems (page) {
  const headings = await page
    .locator('h1, h2, h3, h4, h5, h6')
    .evaluateAll((elements) => elements.map((element) => ({
      level: Number(element.tagName[1]),
      text: (element.textContent ?? '').trim().replace(/\s+/g, ' ')
        .slice(0, 80)
    })))
  const h1Count = headings.filter((heading) => heading.level === 1).length
  const skipped = headings
    .filter((heading, i) => i > 0 &&
      heading.level > headings[i - 1].level + 1)
    .map((heading) => `skipped to h${heading.level} "${heading.text}"`)

  return [
    ...(h1Count === 1 ? [] : [`${h1Count} h1 headings`]),
    ...skipped
  ]
}

/**
 * Tabs through the page from the top, recording each stop once.
 *
 * @param {import('@playwright/test').Page} page - The page to tab through.
 * @returns {Promise<{ stops: TabStop[], complete: boolean }>} The stops, in
 *   tab order, and whether focus came back round before MAX_TAB_STOPS.
 */
async function tabStops (page) {
  await page.evaluate(() => {
    if (document.activeElement instanceof window.HTMLElement) {
      document.activeElement.blur()
    }

    window.scrollTo(0, 0)
  })

  const stops = []
  const seen = new Set()

  for (let i = 0; i < MAX_TAB_STOPS; i++) {
    await page.keyboard.press('Tab')

    const stop = await page.evaluate(({ focusBackground }) => {
      const element = document.activeElement

      if (!(element instanceof window.HTMLElement) || element === document.body) {
        return null
      }

      // Some components draw the ring on a wrapper (:focus-within), so look
      // at the element and up to 3 of its parents
      const nodes = []

      for (
        let node = element, depth = 0;
        node && depth < 4;
        node = node.parentElement, depth++
      ) {
        nodes.push(node)
      }

      // `transparent` computes to rgba(0, 0, 0, 0)
      const isTransparent = (color) => /^rgba\(.*,\s*0\)$/.test(color)

      // The styles a focus indicator is drawn with, copied: a computed
      // style object changes as focus moves
      const focusStyles = (node) => {
        const style = window.getComputedStyle(node)

        return {
          outline: style.outlineStyle !== 'none' &&
            parseFloat(style.outlineWidth) > 0 &&
          !isTransparent(style.outlineColor)
            ? `${style.outlineStyle} ${style.outlineWidth} ${style.outlineColor}`
            : 'none',
          boxShadow: style.boxShadow,
          background: style.backgroundColor
        }
      }

      const focused = nodes.map(focusStyles)

      // The same styles without focus, so a shadow or outline the control
      // always has doesn't pass for a focus indicator. focusVisible: true
      // keeps :focus-visible matching when focus goes back
      element.blur()
      const unfocused = nodes.map(focusStyles)
      element.focus({ preventScroll: true, focusVisible: true })

      // Visible, and only there while focused
      const focusVisible = focused.some((style, i) =>
        (style.outline !== 'none' &&
          style.outline !== unfocused[i].outline) ||
        (style.boxShadow !== 'none' &&
          style.boxShadow !== unfocused[i].boxShadow) ||
        (style.background === focusBackground &&
          style.background !== unfocused[i].background))

      // Never read input values: one may hold something private
      const label = (element.innerText ||
        element.getAttribute('aria-label') ||
        (element instanceof window.HTMLInputElement &&
          element.labels?.[0]?.innerText) ||
        element.getAttribute('name') ||
        '').trim().replace(/\s+/g, ' ').slice(0, 60)
      const box = element.getBoundingClientRect()
      const tag = element.tagName.toLowerCase()

      return {
        key: `${tag}|${label}|${Math.round(box.top + window.scrollY)}|${
          Math.round(box.left)}`,
        description: `${tag} "${label}"`,
        focusVisible,
        inline: window.getComputedStyle(element).display === 'inline',
        width: Math.round(box.width),
        height: Math.round(box.height)
      }
    }, { focusBackground: GOVUK_FOCUS_BACKGROUND })

    if (!stop || seen.has(stop.key)) {
      return { stops, complete: true }
    }

    seen.add(stop.key)
    stops.push(stop)
  }

  return { stops, complete: false }
}

/**
 * Finds keyboard tab stops that show no focus style at all. It cannot tell
 * whether a style is easy to see, so tab through by hand as well.
 *
 * @param {import('@playwright/test').Page} page - The page to check.
 * @returns {Promise<string[]>} The stops with no visible focus, and a note
 *   when the page has too many stops to check them all.
 */
async function findFocusIndicatorGaps (page) {
  const { stops, complete } = await tabStops(page)

  return [
    ...stops
      .filter((stop) => !stop.focusVisible)
      .map((stop) => stop.description),
    ...(complete
      ? []
      : [`more than ${MAX_TAB_STOPS} tab stops; the rest were not checked`])
  ]
}

/**
 * Finds tab stops smaller than 24 by 24 pixels. Links inside a sentence are
 * exempt from WCAG 2.5.8, and so is a control with enough space around it,
 * so these are for checking by hand rather than failures.
 *
 * @param {import('@playwright/test').Page} page - The page to check.
 * @returns {Promise<string[]>} The small stops, with their sizes.
 */
async function findSmallTargets (page) {
  const { stops } = await tabStops(page)

  return stops
    .filter((stop) => !stop.inline &&
      (stop.width < MIN_TARGET_SIZE || stop.height < MIN_TARGET_SIZE))
    .map((stop) => `${stop.description} ${stop.width}x${stop.height}`)
}

/**
 * Finds content that makes the page scroll sideways at 320 pixels wide, the
 * width WCAG 1.4.10 reflow is judged at. Restores the viewport afterwards.
 *
 * @param {import('@playwright/test').Page} page - The page to check.
 * @returns {Promise<string[]>} Up to 5 elements wider than the viewport,
 *   empty when nothing scrolls sideways.
 */
async function findReflowOverflow (page) {
  const viewport = page.viewportSize()

  await page.setViewportSize(NARROW_VIEWPORT)

  // Lets layout settle at the new width before measuring
  await page.evaluate(() => new Promise((resolve) => {
    window.requestAnimationFrame(() => window.requestAnimationFrame(resolve))
  }))

  const overflow = await page.evaluate(() => {
    const width = document.documentElement.clientWidth

    if (document.documentElement.scrollWidth <= width + 1) {
      return []
    }

    return [...document.querySelectorAll('body *')]
      .filter((element) => element.getBoundingClientRect().right > width + 1)
      .slice(0, 5)
      .map((element) => element.tagName.toLowerCase() +
        (element.id ? `#${element.id}` : '') +
        (typeof element.className === 'string' && element.className.trim()
          ? `.${element.className.trim().split(/\s+/).join('.')}`
          : ''))
  })

  if (viewport) {
    await page.setViewportSize(viewport)
  }

  return overflow
}

/**
 * Finds problems with a GOV.UK error state: the title must start "Error:",
 * the error summary must have focus, and each of its links must point to a
 * field on the page. Check before anything else moves focus.
 *
 * @param {import('@playwright/test').Page} page - A page showing errors.
 * @returns {Promise<string[]>} One description per problem.
 */
async function findErrorStateProblems (page) {
  return page.evaluate(() => {
    const summary = document.querySelector('.govuk-error-summary')

    if (!summary) {
      return ['no error summary shown']
    }

    const missingTargets = [...summary.querySelectorAll('a[href^="#"]')]
      .map((link) => link.getAttribute('href') ?? '')
      .filter((href) => !document.getElementById(href.slice(1)))
      .map((href) => `error link to missing field ${href}`)
    const focused = summary === document.activeElement ||
      summary.contains(document.activeElement)

    return [
      ...(document.title.startsWith('Error:')
        ? []
        : [`title does not start "Error:": ${document.title}`]),
      ...(focused ? [] : ['error summary does not have focus']),
      ...missingTargets
    ]
  })
}

export {
  findAccessibilityViolations,
  findErrorStateProblems,
  findFocusIndicatorGaps,
  findHeadingProblems,
  findReflowOverflow,
  findSmallTargets
}
