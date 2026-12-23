# rpa-ai-guidance-hub-tests

Journey tests for the RPA AI Guidance Hub, run by the CDP Portal against a
deployed environment.

- browser tests with [Playwright](https://playwright.dev/), in Chrome and
  Edge on desktop and Chrome on a small laptop
- accessibility checks against WCAG 2.2 AA with
  [axe-core](https://github.com/dequelabs/axe-core-npm/tree/develop/packages/playwright)
- [Allure](https://allurereport.org/) reports, published to S3 for the portal

## Requirements

- Node.js `>= v24` (`nvm use` picks up `.nvmrc`)
- Docker, to run the suite in the same image CDP uses
- The UI running on `http://localhost:3000`, for runs from this repo. The
  easiest way is `docker compose up --build` in
  [rpa-ai-guidance-hub-dev](https://github.com/DEFRA/rpa-ai-guidance-hub-dev).

The usual way to run the suite is from rpa-ai-guidance-hub-dev with
`uv run task journey`: it builds this image, starts the stack, and writes each
run's report to `reports/journey/<timestamp>/` there.

## Setup

```bash
npm ci
cp .env.example .env
```

To run on the host rather than in Docker, also install the browsers:

```bash
npx playwright install
```

## Running the tests

| Script                | What it does                                              |
| --------------------- | --------------------------------------------------------- |
| `npm test`            | Run every project against `UI_BASE_URL` on the host       |
| `npm run test:debug`  | Step through with the Playwright inspector                |
| `npm run test:ui`     | Open Playwright's UI mode                                 |
| `npm run docker:test` | Build the CDP image and run the suite in it               |
| `npm run report`      | Build the Allure report from `allure-results/`            |
| `npm run report:open` | Open the Allure report                                    |
| `npm run lint`        | Lint with neostandard                                     |

Run a single browser by passing a project name from `playwright.config.js`:

```bash
npm test -- --project=chrome
```

Point the suite at a different UI with `UI_BASE_URL`:

```bash
UI_BASE_URL=http://localhost:3001 npm test
```

### Profiles

A profile picks which projects run. Set it with `PROFILE`, which the CDP
Portal passes, or `JOURNEY_PROFILE`, which wins and is what
rpa-ai-guidance-hub-dev passes, in upper or lower case. An unknown name stops
the run and lists the profiles.

| Profile  | What it runs                                                     |
| -------- | ---------------------------------------------------------------- |
| `smoke`  | Every journey except the upload one, in `chrome` only            |
| `full`   | `smoke`, plus the other browsers and the accessibility checks. The default |
| `upload` | Only the upload journey, in Chrome                               |

Uploads are opt-in, as in
[rpa-ai-guidance-hub-perf-tests](https://github.com/DEFRA/rpa-ai-guidance-hub-perf-tests):
they run only in `upload`, because each one leaves a version on a guide that
the UI can't delete. No profile runs them beside other journeys.

```bash
PROFILE=upload npm test
```

Each profile runs `setup` first, and `smoke` and `full` also run `discover`.

### Projects and tags

| Project               | Runs                                                 |
| --------------------- | ---------------------------------------------------- |
| `setup`               | Signs in once and saves the session                  |
| `discover`            | Finds the environment's guides and their sections    |
| `chrome`              | Every journey except `@upload`, at 1280 by 720       |
| `edge`                | Every journey except `@upload`, with Edge's user agent |
| `chrome:small-laptop` | Every journey except `@upload`, at 1024 by 640       |
| `accessibility`       | `tests/e2e/accessibility/`, in Chrome only           |
| `upload`              | Only `@upload`, in the `upload` profile              |

Chrome and Edge both run Playwright's own Chromium: branded Chrome and Edge
have no Linux arm64 build, so they'd stop the image building on arm64. The
small laptop is a 1280 by 800 screen at Windows' default 125% scaling, which
puts it below the UI's 1100px layout breakpoint.

| Tag           | Marks                                                      |
| ------------- | ---------------------------------------------------------- |
| `@signed-out` | Tests that need no sign-in, so they run anywhere           |
| `@upload`     | The upload journey, which adds a version to a live guide   |

Run a subset with `--grep`, or leave one out with `--grep-invert`.
`--grep` doesn't stop `setup` and `discover` running, so add `--no-deps` to
run `@signed-out` tests where the suite can't sign in:

```bash
npm test -- --grep @signed-out --no-deps
npm test -- --project=chrome
```

## Signing in

`auth.setup.js` signs in with `GET /login`, without following the redirect,
and saves the session to `playwright/.auth/user.json` (ignored by git and
Docker). Every other project starts from that file.

- **Locally** the UI runs with `AUTH_PROVIDER=local` and signs in its dev
  user straight away. Nothing to set.
- **On CDP** the UI uses Entra, which a test can't complete. The suite sends
  `PERF_TEST_SIGN_IN_SECRET` in the `x-perf-test-sign-in-secret` header, and
  the UI signs in its perf test user instead, as it does for
  [rpa-ai-guidance-hub-perf-tests](https://github.com/DEFRA/rpa-ai-guidance-hub-perf-tests).
  The UI allows this on `dev`, `test` and `perf-test` only. In each, set
  `PERF_TEST_SIGN_IN_ENABLED=true` on the UI, and `PERF_TEST_SIGN_IN_SECRET`
  as a CDP Portal secret on both the UI and this suite, with the same value
  of at least 32 characters. The run stops at sign-in, with a message
  saying so, if `ENVIRONMENT` is set and the secret is not.

### One user for every test

Every test signs in as the same user, so the suite runs on one worker
(`workers: 1`). Tests that change the user's state put it back afterwards in
a fixture's teardown: pins (`unpinnedGuide`), case bookmarks (`caseId`) and
reading preferences (`savedReadingPreferences`). A guide unpinned and pinned
again goes to the top of the user's pins. Raising `workers` needs a user per
worker first.

Tests never depend on a guide's title. The `discover` project lists every
guide on the hub (after clearing its filters), checks the "N guides" heading
against the links, leaves out `JOURNEY TEST` and `PERF TEST` guides, and reads
each guide's sections into `playwright/.discovery/guides.json`. The `guides`,
`knownGuide` and `searchTerms` fixtures come from that file, so the suite runs
against whatever guides an environment has. Search terms are built as the
perf suite builds them: titles and headings as phrases, and longer heading
words alone.

### The upload journey

Uploads go live at once and the UI can't delete a guide, so
`upload-guidance.test.js` adds a version to one guide, `JOURNEY TEST upload
guide`, which it makes the first time it can't find it. Each version's title
carries a unique token. It runs only in the `upload` [profile](#profiles).

## Accessibility

The `accessibility` project runs the checks from the team's
`accessibility-checks` Claude Code skill as Playwright tests, on every key
page and error state:

- axe-core with the WCAG 2.0, 2.1 and 2.2 A and AA rules
- one h1, and no skipped heading levels
- a visible focus style on every tab stop
- no sideways scrolling at 320 pixels wide (reflow)
- for error states: a title starting "Error:", focus on the error summary,
  and summary links that point to real fields

Targets under 24 by 24 pixels are added to the report as `small target`
annotations rather than failures: links in a sentence and well-spaced
controls are exempt, so check each by hand.

Automated checks find only some problems. They don't replace testing with a
keyboard and screen readers, or the audit a service needs before public beta.

## Layout

Tests follow the AICE testing standards: each file under `tests/e2e/` is
named after the journey it drives, not after anything in the UI's source.

```text
tests/
├── data/
│   └── mock-guide.docx          # made-up guide for the upload journey
├── e2e/
│   ├── accessibility/           # the accessibility project
│   ├── support/
│   │   ├── pages/               # page helpers (factory functions)
│   │   ├── sign-in.js
│   │   ├── state.js             # reads and restores per-user state
│   │   └── test.js              # test + expect with the suite's fixtures
│   ├── auth.setup.js
│   └── *.test.js                # one file per journey
├── fixtures/                    # data factories
└── helpers/
    └── accessibility.js         # axe and the skill's checks
```

Import `test` and `expect` from `tests/e2e/support/test.js`, not from
`@playwright/test`.

## Running on CDP

Tests run from the CDP Portal under Test Suites. The image is rebuilt by
`.github/workflows/publish.yml` when a pull request merges into `main`.

On CDP the platform sets `ENVIRONMENT`, which (unless it is `local`) switches the suite to
`https://rpa-ai-guidance-hub-ui.<ENVIRONMENT>.cdp-int.defra.cloud`, turns on
two retries and routes the browser through `HTTP_PROXY`.

Choose the [profile](#profiles) in the Portal: it passes `PROFILE`. With none
chosen the suite runs `full`, which uploads nothing.

`entrypoint.sh` runs under `tini`, so a stop from the portal reaches it. It:

1. runs Playwright, passing on any arguments (e.g. `--project=chrome`)
2. builds the Allure report, even when tests fail or the run is stopped
3. writes it to `REPORTS_DIR` (default `/app/allure-report`) and publishes
   that to `RESULTS_OUTPUT_S3_PATH`, if it is set
4. exits with Playwright's exit code, or 1 if the report was not written or
   could not be published

`npm run docker:test` runs the same image against the UI on the host, with
floci standing in for the S3 bucket, so the publish step is exercised
too. The image builds natively on both arm64 and amd64.

The `mcr.microsoft.com/playwright` image in the `Dockerfile` must be the same
version as `@playwright/test` in `package.json`. Dependabot raises them as
separate pull requests, and the pull request check fails until both match:
bump the other one on the same branch before merging.

## Licence

THIS INFORMATION IS LICENSED UNDER THE CONDITIONS OF THE OPEN GOVERNMENT LICENCE found at:

<http://www.nationalarchives.gov.uk/doc/open-government-licence/version/3>

The following attribution statement MUST be cited in your products and applications when using this information.

> Contains public sector information licensed under the Open Government licence v3

### About the licence

The Open Government Licence (OGL) was developed by the Controller of Her Majesty's Stationery Office (HMSO) to enable
information providers in the public sector to license the use and re-use of their information under a common open
licence.

It is designed to encourage use and re-use of information freely and flexibly, with only a few conditions.
