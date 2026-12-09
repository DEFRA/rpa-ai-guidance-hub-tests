// @ts-check
import { readFile } from 'node:fs/promises'

/**
 * The guides an environment has, found at run time by discover.setup.js.
 * Real titles can't be committed, so every guide, section and search term
 * the tests use comes from the pages themselves, as the perf suite's does.
 */

const DISCOVERY_FILE = 'playwright/.discovery/guides.json'

// Guides the test suites make themselves, left out of discovery
const TEST_GUIDE_PREFIXES = ['JOURNEY TEST', 'PERF TEST']

// Shorter heading words are too common to say much about a search
const MIN_WORD_LENGTH = 5

const COMMON_WORDS = new Set([
  'about', 'after', 'before', 'their', 'there', 'these', 'those', 'where',
  'which', 'while', 'would', 'should', 'could', 'other', 'under'
])

/** Heading numbers such as "7.", "7.2" or "2 1". */
const SECTION_NUMBER = /^(?:\d+(?:\.\d+)*\.?\s+)+/

/**
 * @typedef {object} Section
 * @property {string} anchor - Its anchor, as `?section=` takes it.
 * @property {string} heading - Its heading, as the contents show it.
 */

/**
 * @typedef {object} Guide
 * @property {string} id - The guide's id.
 * @property {string} path - The guide's path, `/guides/{id}`.
 * @property {string} title - Its title, as the hub links it.
 * @property {Section[]} sections - Its sections, in contents order,
 *   sub-headings included.
 * @property {number} pageCount - Its top-level sections, which the stepper
 *   format shows one to a page.
 */

/**
 * @typedef {object} SearchTerm
 * @property {string} term - The words to search for.
 * @property {'title'|'heading'|'word'} kind - Where they came from.
 * @property {string} [guideId] - For a title, the guide it must find.
 */

/**
 * Whether a title is one of a test suite's own guides.
 *
 * @param {string} title - A guide's title.
 * @returns {boolean} True for a test guide.
 */
function isTestGuide (title) {
  return TEST_GUIDE_PREFIXES.some((prefix) => title.startsWith(prefix))
}

/**
 * Collapses runs of white space, as the page shows text.
 *
 * @param {string} text - Text from a page.
 * @returns {string} The text, trimmed, with single spaces.
 */
function normaliseText (text) {
  return text.replace(/\s+/g, ' ').trim()
}

/**
 * The guides discover.setup.js found.
 *
 * @returns {Promise<Guide[]>} The guides, at least one.
 */
async function readDiscoveredGuides () {
  return JSON.parse(await readFile(DISCOVERY_FILE, 'utf8'))
}

/**
 * Search terms search must find, from the guides discovered: each title and
 * heading as a phrase, and the longer heading words alone. Search doesn't
 * match a word that is only in a title, so title words are left out. A
 * title keeps its guide's id, so a search for it can check it finds that
 * guide.
 *
 * @param {Guide[]} guides - The guides discovered.
 * @returns {SearchTerm[]} The terms, without repeats of a kind.
 */
function termsFromGuides (guides) {
  /** @type {Map<string, SearchTerm>} */
  const terms = new Map()

  /**
   * @param {string} term
   * @param {SearchTerm['kind']} kind
   * @param {{ guideId?: string }} [extra]
   */
  const add = (term, kind, extra = {}) => {
    // Repeats are dropped within a kind only, so a heading that matches a
    // title is still a heading; a title is kept per guide, for its id
    const key = [kind, extra.guideId ?? '', term.toLowerCase()].join('|')

    if (!terms.has(key)) {
      terms.set(key, { term, kind, ...extra })
    }
  }

  for (const guide of guides) {
    const headings = guide.sections
      .map((section) =>
        normaliseText(section.heading.replace(SECTION_NUMBER, '')))
      .filter(Boolean)

    add(guide.title, 'title', { guideId: guide.id })
    headings.forEach((heading) => add(heading, 'heading'))
    headings
      .flatMap((heading) => heading.toLowerCase().match(/\p{L}+/gu) ?? [])
      .filter((word) => word.length >= MIN_WORD_LENGTH &&
        !COMMON_WORDS.has(word))
      .forEach((word) => add(word, 'word'))
  }

  return [...terms.values()]
}

/**
 * A heading from a guide, without its number: words the guide must match
 * when searched, and that search must find it by.
 *
 * @param {Guide} guide - A guide with at least one section.
 * @returns {string} The heading's words.
 */
function headingTermFor (guide) {
  const [heading] = termsFromGuides([guide])
    .filter((entry) => entry.kind === 'heading')

  return heading?.term ?? guide.title
}

export {
  DISCOVERY_FILE,
  headingTermFor,
  isTestGuide,
  normaliseText,
  readDiscoveredGuides,
  termsFromGuides
}
