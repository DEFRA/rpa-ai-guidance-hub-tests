# rpa-ai-guidance-hub-tests

Journey tests for the RPA AI Guidance Hub, run by the CDP Portal against a
deployed environment.

- browser tests with [Playwright](https://playwright.dev/), across Chromium,
  Firefox and WebKit, desktop and mobile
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
npm test -- --project=chromium
```

Point the suite at a different UI with `UI_BASE_URL`:

```bash
UI_BASE_URL=http://localhost:3001 npm test
```

## Layout

Tests follow the AICE testing standards: each file under `tests/e2e/` is
named after the journey it drives, not after anything in the UI's source.
Shared helpers live in `tests/helpers/`.

```text
tests/
├── e2e/
│   └── home-page.test.js
└── helpers/
    └── accessibility.js
```

## Running on CDP

Tests run from the CDP Portal under Test Suites. The image is rebuilt by
`.github/workflows/publish.yml` when a pull request merges into `main`.

On CDP the platform sets `ENVIRONMENT`, which (unless it is `local`) switches the suite to
`https://rpa-ai-guidance-hub-ui.<ENVIRONMENT>.cdp-int.defra.cloud`, turns on
two retries and routes the browser through `HTTP_PROXY`.

`entrypoint.sh` runs under `tini`, so a stop from the portal reaches it. It:

1. runs Playwright, passing on any arguments (e.g. `--project=chromium`)
2. builds the Allure report, even when tests fail or the run is stopped
3. writes it to `REPORTS_DIR` (default `/app/allure-report`) and publishes
   that to `RESULTS_OUTPUT_S3_PATH`, if it is set
4. exits with Playwright's exit code, or 1 if the report was not written or
   could not be published

`npm run docker:test` runs the same image against the UI on the host, with
LocalStack standing in for the S3 bucket, so the publish step is exercised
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
