// @ts-check

// The UI's perf-test sign-in bypass reads this header on GET /login
const SIGN_IN_SECRET_HEADER = 'x-perf-test-sign-in-secret'

const AUTH_FILE = 'playwright/.auth/user.json'

/**
 * The headers GET /login needs to sign in without a person at Entra.
 *
 * Locally the UI signs in its dev user (AUTH_PROVIDER=local) and needs none.
 * On CDP the UI uses Entra, and signs in its perf test user only when the
 * request carries PERF_TEST_SIGN_IN_SECRET, which the UI honours on
 * dev, test and perf-test only, with PERF_TEST_SIGN_IN_ENABLED set there.
 *
 * @param {NodeJS.ProcessEnv} env - The environment to read.
 * @returns {Record<string, string>} The headers to send.
 * @throws {Error} When the suite targets CDP without the secret.
 */
function signInHeaders (env) {
  const environment = env.ENVIRONMENT
  const isCdp = Boolean(environment) && environment !== 'local'
  const secret = env.PERF_TEST_SIGN_IN_SECRET

  if (secret) {
    return { [SIGN_IN_SECRET_HEADER]: secret }
  }

  if (isCdp) {
    throw new Error(
      `PERF_TEST_SIGN_IN_SECRET is not set, so the suite cannot sign in on ${
        environment}. Set it as a CDP Portal secret on this suite.`
    )
  }

  return {}
}

/**
 * Signs a page's browser context in, without following the redirect, so a
 * hand-off to Entra fails here rather than on a page the proxy can't reach.
 *
 * Call it only from a test with tracing off (`test.use({ trace: 'off' })`).
 * A trace records every request a test makes, through any request context,
 * headers included, and the report it is attached to is published, so a
 * traced call would publish PERF_TEST_SIGN_IN_SECRET.
 *
 * @param {import('@playwright/test').Page} page - The page to sign in.
 * @returns {Promise<import('@playwright/test').APIResponse>} The response
 *   to GET /login.
 */
async function signIn (page) {
  // page.request shares the context's cookies, so the session sticks
  return page.request.get('/login', {
    headers: signInHeaders(process.env),
    maxRedirects: 0
  })
}

export {
  AUTH_FILE,
  signIn,
  signInHeaders
}
