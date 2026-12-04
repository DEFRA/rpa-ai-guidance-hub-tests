---
name: playwright-e2e-tests
description: Use when writing, reviewing or refactoring Playwright end-to-end tests for the RPA Guidance Hub in this repo, applying the Defra AICE JavaScript style guide, testing standards and Playwright best practices, for runs on CDP.
---

# Playwright E2E tests (Defra AICE)

Write Playwright tests that follow three sources, in this order of precedence:

1. The AICE JavaScript Style Guide (the `aice-javascript:javascript-style-guide`
   skill)
2. The AICE JavaScript Testing Standards (the
   `aice-javascript:javascript-testing-standards` skill)
3. Playwright's own best practices (https://playwright.dev/docs/best-practices)

Load the first two skills before writing any test: this skill summarises them
for Playwright and does not replace them. Where the team guides and Playwright
defaults conflict, this skill says which wins and why (see "Reconciled
conflicts"). For anything not covered, stay consistent with the existing suite.

## This repo

- The suite tests the **UI** (`rpa-ai-guidance-hub-ui`), through the browser.
  It runs from the CDP Portal against a deployed environment, and locally
  from `rpa-ai-guidance-hub-dev` with `uv run task journey`.
- `playwright.config.js` is the source of truth for how a run is configured.
  Read it before changing anything. Its contract with the platform:
  - `ENVIRONMENT` is set by CDP. `local` or unset means a developer run. Any
    other value targets
    `https://rpa-ai-guidance-hub-ui.<ENVIRONMENT>.cdp-int.defra.cloud`, with
    retries and traces on first retry.
  - `UI_BASE_URL` overrides the target whenever it is set. Never read
    `BASE_URL`, and never hard-code a host in a test.
  - `HTTP_PROXY` is the CDP proxy for browser traffic.
  - `REPORTS_DIR` is where `entrypoint.sh` writes the Allure report;
    `RESULTS_OUTPUT_S3_PATH` is where it publishes it.
- Reporting is Allure (`allure-playwright`), because the CDP Portal serves the
  report that `entrypoint.sh` uploads. Keep the reporter. Don't add a
  reporter that replaces it.
- `workers: 1` and `fullyParallel: false` are set today. Write every test as
  if it runs in parallel anyway (see "Isolation"), so that setting can change
  without rewriting tests. Don't rely on the current serial run.
- The shared axe helper is `tests/helpers/accessibility.js`
  (`findAccessibilityViolations`). Use it rather than adding a second copy of
  the WCAG tag list.
- Browsers: Chromium, Firefox, WebKit, and iPhone and Pixel emulation. A test
  must pass in all of them. Don't add browser-specific branches.
- The sign-in flow hands off to an identity provider, so tests don't follow
  `/login`. Assert its `href`, as `home-page.test.js` does.
- Follow `tests/e2e/home-page.test.js` as the worked example of these rules.

## Workflow

1. **Read before writing.** Open `playwright.config.js`, `tests/e2e/`,
   `tests/e2e/support/` (once it exists), `tests/helpers/` and
   `tests/fixtures/`. Reuse existing fixtures, page helpers and data factories
   rather than adding parallel ones.
2. **Name the journey.** An e2e test addresses a journey through the running
   system ("search for guidance", "review a draft"), not a file. List the
   branches that matter (happy path, validation error, rejection, auth
   expiry).
3. **Find user-facing locators.** Check each element's role and accessible
   name in the real page (`npx playwright codegen <url>` or the inspector). If
   an element has no usable role or label, that is often an accessibility bug
   worth raising before reaching for a test id.
4. **Write the test** using the rules below.
5. **Run it and prove it can fail.** Run the file with
   `npm test -- tests/e2e/<file> --project=chromium`, then `--repeat-each=5`
   for new tests to flush out flakiness. Break the behaviour (or the
   expectation) once and confirm the test goes red.
6. **Run it as CDP does:** `uv run task journey` in `rpa-ai-guidance-hub-dev`,
   or `npm run docker:test` here. Both run the real image and entrypoint.
7. **Lint** with `npm run lint`.
8. **Self-review** against the checklist at the end.

## Layout and naming

- E2E tests live in `tests/e2e/`, never beside source. They mirror nothing in
  the UI's `src/`; each file is named after the journey in kebab-case with a
  `.test.js` suffix: `tests/e2e/search-for-guidance.test.js`.
- Playwright `test.extend` fixtures and page helpers go in
  `tests/e2e/support/`. Keep `tests/fixtures/` for the team's data and
  response factories (Testing Standards 1.3). The two meanings of "fixture"
  must not share a folder.
- Plain helpers that are not Playwright fixtures (like the axe helper) go in
  `tests/helpers/`.
- If the repo later gains a Vitest suite, exclude `tests/e2e/**` from Vitest's
  config so the two runners never collide.
- Setup projects: `tests/e2e/auth.setup.js`. Saved auth state goes in
  `playwright/.auth/`, and that folder must be in `.gitignore` and
  `.dockerignore`.

```text
tests/
├── e2e/
│   ├── support/
│   │   ├── test.js              # extended test + expect, named exports
│   │   └── pages/
│   │       └── search-page.js   # page helper factory
│   ├── auth.setup.js
│   ├── home-page.test.js
│   └── search-for-guidance.test.js
├── fixtures/
│   └── guides.js                # data factories with overrides
└── helpers/
    └── accessibility.js
```

## Code style (from the AICE JS guide)

- ES modules only; imports at the top, external then internal; named exports
  at the bottom. No default exports (except the config files below).
- No semicolons, single quotes, 2-space indent, 80-char lines.
- `const` by default, `let` only when reassigned, never `var`.
- Named helpers are function declarations. Arrow functions only for callbacks
  (`test(...)`, `test.step(...)`, `page.route(...)`, fixture values), always
  with parentheses around parameters: `async ({ page }) => {}`.
- Object methods use method syntax: `async submit () {}`.
- No classes for page objects; use factory functions (see below).
- JSDoc on exported helpers and fixtures: purpose, params, return. Nothing
  self-evident, no authors or versions.

## Test structure

- Titles are present-tense sentences of observable behaviour, written for
  someone reading CI output at 3am:
  `test('shows an error when the search is empty', ...)`.
  Never `'should work'`, `'test 1'`, or a title promising more than it asserts.
- Nest `test.describe` only when setup genuinely varies between sibling tests
  ("when signed in as an editor", "when the guide is already published"). A
  describe that establishes nothing is a heading; delete it and fold the label
  into test titles. About three real levels is the default.
- Long journeys: use `test.step('enters the search term', async () => {})`
  to label phases in the report, instead of comments or nested describes.
- No Given/When/Then DSLs, no Gherkin, no playwright-bdd.
- No conditionals or try/catch in tests. If a test needs `if`, it is two tests.
- Use a loop over a data array only for a real matrix, with the varying value
  in the title.

```javascript
import { expect, test } from './support/test.js'

test.describe('when the user is signed in', () => {
  test('finds a guide by its name', async ({ page }) => {
    await page.goto('/search')

    await test.step('searches for the guide', async () => {
      await page.getByLabel('Search guidance').fill('Sustainable Farming')
      await page.getByRole('button', { name: 'Search' }).click()
    })

    await expect(page.getByRole('heading', { level: 1 }))
      .toHaveText('Search results')
    await expect(page.getByRole('link', { name: /Sustainable Farming/ }))
      .toBeVisible()
  })
})
```

## Isolation

- Every test must pass alone, in any order, in parallel. Each test gets a
  fresh browser context (cookies, storage); do not defeat that.
- Avoid `test.describe.serial` and tests that rely on state left by an earlier
  test.
- Share setup with `beforeEach` or a fixture, but a little duplication is fine
  when it keeps a test readable.
- Create test data per test through the app's API (the `request` fixture) or
  a fixture, using factories from `tests/fixtures/` with overrides. Make
  identifiers unique (`crypto.randomUUID()`), and delete what you created in
  the fixture's teardown. Never share a mutable data object between tests.
- The suite also runs against shared CDP environments. Never create, change or
  delete data you didn't create in the same test, and never depend on data
  that may not exist in every environment (`dev`, `test`, `perf-test`).
- Any server-side state a test changes (feature flags, account settings) is
  restored in teardown, the same as the team's rule for mutated globals.

## Locators

Priority order; drop down only when the one above can't identify the element:

1. `getByRole(role, { name })` - mirrors how users and assistive tech see it
2. `getByLabel` - form fields (GOV.UK inputs always have labels)
3. `getByPlaceholder`, `getByText`, `getByAltText`, `getByTitle`
4. `getByTestId` - an explicit contract for things with no user-facing hook
5. CSS - last resort, never tied to styling classes. Never XPath.

- Scope with chaining and filtering instead of long selectors or `nth()`:
  ```javascript
  const row = page.getByRole('row').filter({ hasText: 'Sustainable Farming' })

  await row.getByRole('link', { name: 'Change' }).click()
  ```
- Use `filter({ has })`, `filter({ hasNot })`, `locator.and()` and
  `locator.or()` rather than structural CSS.
- `first()`, `last()` and `nth()` only when order is the behaviour under
  test; they hide ambiguity otherwise.
- No ElementHandles (`page.$`, `page.$$`, `waitForSelector`). Locators are
  lazy and re-resolve; handles go stale.
- Never `{ force: true }` or `page.evaluate` to click; if an action isn't
  actionable, the user can't do it either. Find out why.
- Accessible names are matched case-insensitively as substrings by default;
  use `exact: true` when a shorter name would match two elements.

## Waiting

- Never `page.waitForTimeout()`. Never `waitForLoadState('networkidle')`.
- Actions auto-wait for actionability; web-first assertions retry. That is
  the waiting strategy.
- When you must wait on the network, start waiting before the action:
  ```javascript
  const saved = page.waitForResponse('**/api/guides')

  await page.getByRole('button', { name: 'Save' }).click()
  await saved
  ```
- For non-DOM conditions use `expect.poll()`; for a block that must
  eventually pass use `expect(async () => {}).toPass()`. Both with a bounded
  timeout.
- Don't raise timeouts to fix flakiness. Find the race.

## Assertions

Use web-first assertions, always awaited:

```javascript
// Do this
await expect(page.getByRole('alert')).toContainText('Saved')

// Not this - checks once, never retries
expect(await page.getByRole('alert').isVisible()).toBe(true)
```

Prefer the most specific matcher: `toHaveText`, `toHaveValue`,
`toHaveURL`, `toHaveCount`, `toBeChecked`, `toHaveAttribute`,
`toHaveAccessibleName` over `toBeVisible`.

**Every test must be able to fail** (Testing Standards 2.3). In practice:

- Assert something only the expected branch produces. GOV.UK pages re-render
  the same page with an error summary on validation failure, so asserting the
  page heading after submit passes in both branches. Assert the destination
  (URL plus heading) and the absence of the error summary, or the specific
  error and its link to the field:
  ```javascript
  const summary = page.getByRole('alert')

  await expect(summary).toContainText('There is a problem')
  await expect(summary.getByRole('link', { name: 'Enter a search term' }))
    .toBeVisible()
  await expect(page.getByLabel('Search guidance')).toBeFocused()
  ```
  (Adjust the summary locator to how the UI renders it; GOV.UK Frontend gives
  the error summary `role="alert"`.)
- Assert relationships, not presence: the reference on the confirmation page
  equals the one shown in the dashboard; the total equals the sum of rows.
- A negative assertion (`not.toBeVisible()`, `toHaveCount(0)`) passes
  instantly if the page hasn't rendered yet. Always pair it with a positive
  assertion that the page has settled first.
- Banned as a test's only assertion: `toBeAttached()` on page chrome,
  `toHaveURL(/.*/)`, `expect(response.ok()).toBeTruthy()`, anything on an
  element present in every branch.
- Don't assert what you configured. Asserting that the UI renders data you
  served via `page.route` is fine (it proves rendering); asserting that your
  route returned what you told it to proves nothing.
- `expect.soft()` is allowed to gather several independent checks on one
  page; the test must still have at least one hard assertion that gates it.
- Regex matchers must not also match the other branch's copy.
- Page titles are `<page title> | RPA Guidance Hub`. Assert the whole string
  with `toHaveTitle`, not a substring.

## Fixtures (`test.extend`)

Put shared setup in fixtures rather than `beforeEach` helpers once it is
used in more than one file. Export `test` and `expect` from
`tests/e2e/support/test.js` and import from there in every test file.

```javascript
// tests/e2e/support/test.js
import { test as base, expect } from '@playwright/test'

import { guideDetails } from '../../fixtures/guides.js'
import { createSearchPage } from './pages/search-page.js'

const test = base.extend({
  searchPage: async ({ page }, use) => {
    await use(createSearchPage(page))
  },

  draftGuide: async ({ request }, use) => {
    const response = await request.post('/api/guides', {
      data: guideDetails({ title: `Draft ${crypto.randomUUID()}` })
    })
    const guide = await response.json()

    await use(guide)

    await request.delete(`/api/guides/${guide.id}`)
  }
})

export { expect, test }
```

(The `/api/guides` paths above illustrate the shape. Use the UI's real
endpoints, and check how it authenticates API calls before relying on
`request`.)

- Fixture values are arrow functions (they are callbacks), and their first
  parameter **must** be an object destructure: Playwright reads it to resolve
  dependencies. Method shorthand or a non-destructured param breaks this.
- Teardown goes after `await use(...)`, so it runs even when the test fails.
- Use `{ scope: 'worker' }` only for expensive, read-only resources.

## Page helpers (instead of class-based POMs)

The team avoids classes, so page objects are factory functions returning
locators and actions, with method syntax.

```javascript
// tests/e2e/support/pages/search-page.js

/**
 * Locators and actions for the /search page.
 *
 * @param {import('@playwright/test').Page} page
 */
function createSearchPage (page) {
  const searchBox = page.getByLabel('Search guidance')
  const searchButton = page.getByRole('button', { name: 'Search' })

  return {
    searchBox,
    errorSummary: page.getByRole('alert'),
    async goto () {
      await page.goto('/search')
    },
    async search (term) {
      await searchBox.fill(term)
      await searchButton.click()
    }
  }
}

export { createSearchPage }
```

- Keep assertions in tests, not in page helpers, so a reader sees what the
  test checks.
- Only extract a page helper when several tests use the same page. One test
  reads better inline.
- Expose locators, not raw selectors; never return ElementHandles.

## Authentication

- The hub is an internal service behind a Defra sign-in. Locally the UI uses a
  dev authentication strategy with no external identity provider; deployed
  environments use the real one. Find out which applies to the environment
  under test before writing a signed-in journey, and ask if it isn't clear.
- Sign in once in a setup project and reuse `storageState`; don't sign in
  through the UI in every test (except the sign-in journey itself).
- If tests change server-side account state, use one account per worker
  (`testInfo.parallelIndex`) so parallel tests don't collide.
- Credentials come from environment variables, never committed, and must be
  added as CDP test-suite secrets. Fail fast with a clear error if they are
  missing. Never log them or attach them to the Allure report.
- Test signed-out behaviour with `test.use({ storageState: { cookies: [],
  origins: [] } })`.

## Network and third parties

- E2E tests drive the real system. Only route what you don't control:
  third-party services, analytics, external links. This matches the team's
  "only mock what you own" rule in reverse: at e2e level, the things you
  don't own are the ones you stub so they can't make the suite flaky.
  ```javascript
  await page.route('**/www.google-analytics.com/**', (route) => route.abort())
  ```
- Don't test links to external sites by following them; assert the `href`.
  CDP's proxy limits what the browser can reach, so a followed external link
  can fail there while passing locally.
- Response bodies served via `page.route` come from `tests/fixtures/`
  factories, recorded with how and when they were verified.
- For time-dependent behaviour (session expiry, deadlines) use `page.clock`
  rather than waiting or changing server time.
- Anything that reaches Bedrock calls the real service at real cost. Don't
  write a test that triggers it repeatedly, and don't run one in a loop with
  `--repeat-each`.

## Accessibility

GOV.UK services must meet WCAG 2.2 AA. Add an axe scan to key pages of each
journey using the repo's helper, which wraps `@axe-core/playwright` with the
WCAG 2.2 AA tags:

```javascript
import { findAccessibilityViolations } from '../helpers/accessibility.js'

test('has no WCAG 2.2 AA violations', async ({ page }) => {
  await page.goto('/search')

  // toEqual, not toHaveLength, so a failure prints each violation
  expect(await findAccessibilityViolations(page)).toEqual([])
})
```

Scan states too (error summary shown, accordion open), not just first load.
Automated scans catch a fraction of issues; they don't replace manual checks.
`toMatchAriaSnapshot` is useful for asserting page structure stays
accessible. For deeper accessibility work, use the `accessibility-checks`
skill.

## Visual comparisons

Use `toHaveScreenshot` sparingly and only where layout is the behaviour.
Generate and compare baselines in the same pinned Playwright Docker image the
Dockerfile uses (`mcr.microsoft.com/playwright:v<exact version>-noble`) so OS
fonts match, and run them in one project only. Mask dynamic content
(`mask: [locator]`) and disable animations. Commit baselines under the test's
`-snapshots` folder and make sure `.dockerignore` lets them into the image.

## Configuration

Don't copy a config from elsewhere. Edit `playwright.config.js`, keeping:

- `baseURL` from `UI_BASE_URL` with the `ENVIRONMENT` fallback, and relative
  `page.goto('/path')` everywhere in tests.
- The `allure-playwright` reporter alongside `list`.
- `forbidOnly` and `retries` driven by whether it is a CDP run, not by `CI`.
- Traces on first retry on CDP; always on for developer runs.
- `testDir: './tests/e2e'`.

```javascript
// Adding a setup project for saved auth state
projects: [
  { name: 'setup', testMatch: /.*\.setup\.js/ },
  {
    name: 'chromium',
    use: {
      ...devices['Desktop Chrome'],
      storageState: 'playwright/.auth/user.json'
    },
    dependencies: ['setup']
  }
]
```

- GOV.UK services are expected to work across common browsers. Keep the
  Firefox, WebKit and mobile projects.
- Retries are for diagnosing flakiness on CDP, not hiding it. A test marked
  flaky in the report is a bug to fix.
- Open traces with `npx playwright show-trace` before reaching for videos or
  screenshots.
- Tag tests (`{ tag: '@smoke' }`) instead of encoding groups in titles, and
  run subsets with `--grep @smoke`.
- `test.skip` / `test.fixme` must carry a reason and an issue link
  (`annotation: { type: 'issue', description: '<url>' }`). `test.only` never
  reaches main (`forbidOnly`).

## Dependencies and CI

- Pin `@playwright/test` (and `@axe-core/playwright`) to exact versions per
  the team's `.npmrc` (`save-exact`, `min-release-age=7`). Let Dependabot
  raise updates; don't run `@latest`. The newest installable version is the
  newest one published at least seven days ago.
- The Playwright image in the `Dockerfile` must be the same version as
  `@playwright/test`. The pull request check fails when they differ, so bump
  both on one branch.
- With `ignore-scripts=true`, install browsers explicitly and only the ones
  the config uses: `npx playwright install --with-deps chromium`. The
  Docker image already has them.
- Every file a test needs at run time must be on the `.dockerignore`
  allow-list, or it won't be in the image.
- Run on Linux in CI, on every PR. Shard (`--shard=1/3`) when the suite gets
  slow. The Allure report is the artifact the CDP Portal shows.

## Linting

- `npm run lint` (neostandard) must pass.
- `eslint-plugin-playwright` is not installed yet. When adding the suite's
  second journey, add its flat `recommended` config scoped to `tests/e2e/**`,
  pinned exactly like other dependencies.
- The team writes JavaScript, so Playwright's suggested
  `@typescript-eslint/no-floating-promises` isn't available without type
  info; rely on the plugin's `missing-playwright-await` rule instead. Add
  `// @ts-check` and JSDoc types in support files for editor checking.
- Rules worth keeping on as errors once the plugin is in:
  `missing-playwright-await`, `no-wait-for-timeout`, `no-networkidle`,
  `no-force-option`, `no-element-handle`, `no-eval`,
  `prefer-web-first-assertions`, `no-conditional-in-test`,
  `no-focused-test`, `valid-title`.

## Reconciled conflicts

| Topic | Playwright default | This skill | Why |
| --- | --- | --- | --- |
| Config exports | `export default defineConfig` | Allowed in `playwright.config.js` and `eslint.config.js` only | The tools require a default export |
| Page objects | Classes | Factory functions with method syntax | Style guide 2.5 discourages classes |
| "Fixtures" | `test.extend` | `test.extend` lives in `tests/e2e/support/`; data factories in `tests/fixtures/` | Avoid clashing with Testing Standards 1.3 |
| Language | TypeScript recommended | JavaScript + JSDoc + `@ts-check` | Team writes JS |
| Versions | `npm i @playwright/test@latest` | Exact pin, Dependabot with 7-day cooldown | Supply-chain rules in style guide 1.4 |
| File suffix | `.spec.ts` in examples | `.test.js` | Style guide 1.3 |
| Mocking | `page.route` freely | Only for things outside our control | Testing Standards 2.4 |
| Reporter | `html` | Allure (plus `list`) | The CDP Portal serves the Allure report |
| Parallelism | `fullyParallel: true` | Tests written to be parallel-safe; config currently serial | Shared CDP environments and the current config |

## Review checklist

- [ ] File in `tests/e2e/`, named after the journey, `.test.js`
- [ ] Imports `test`/`expect` from `./support/test.js` (or
      `@playwright/test` until that file exists)
- [ ] No semicolons, single quotes, 80 chars, named exports, no classes
- [ ] Titles state observable behaviour; no label-only describes
- [ ] Locators are role/label first; no XPath, styling classes, handles
- [ ] No `waitForTimeout`, `networkidle`, `force`, `isVisible()` assertions
- [ ] Every assertion is awaited and web-first
- [ ] Each test asserts something only its branch produces, and was seen to
      fail
- [ ] Negative assertions are preceded by a positive "page settled" one
- [ ] Passes alone, in parallel and with `--repeat-each=5`, in every project
- [ ] Creates and cleans up its own data; restores any state it changed;
      works in every CDP environment
- [ ] Only third-party/uncontrolled traffic is routed
- [ ] Key pages have an axe scan to WCAG 2.2 AA
- [ ] No hard-coded host, no `BASE_URL`, no secrets in the repo or report
- [ ] `npm run lint` passes, and `uv run task journey` or
      `npm run docker:test` passes
