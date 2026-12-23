#!/bin/sh
# Runs the Playwright suite, builds the Allure report, publishes it to
# RESULTS_OUTPUT_S3_PATH for the CDP Portal, and exits with Playwright's code.
# Arguments go to `playwright test`, e.g. --project=chromium.

echo "run_id: ${RUN_ID:-<none>} in ${ENVIRONMENT:-local}"
# playwright.config.js picks the projects; JOURNEY_PROFILE wins over PROFILE
echo "profile: ${JOURNEY_PROFILE:-${PROFILE:-full}}"

APP_DIR=$(cd "$(dirname "$0")" && pwd)
RESULTS_DIR="${APP_DIR}/allure-results"
# rpa-ai-guidance-hub-dev mounts its per-run reports folder at REPORTS_DIR
REPORT_DIR="${REPORTS_DIR:-${APP_DIR}/allure-report}"

# Contents, not the folders: compose bind-mounts them, so they can't be removed.
# Stops a reused folder publishing an earlier run's results.
mkdir -p "$RESULTS_DIR" "$REPORT_DIR"
rm -rf "${RESULTS_DIR:?}"/* "${REPORT_DIR:?}"/*

cd "$APP_DIR" || exit 1

# Playwright runs in the background so the trap can pass SIGTERM to it alone,
# and the report is still built and published for a stopped run.
./node_modules/.bin/playwright test "$@" &
playwright_pid=$!

trap 'echo "Stop requested; asking Playwright to finish"; kill -TERM "$playwright_pid" 2>/dev/null' TERM INT

# Wait once even if Playwright has exited, to keep its code; a trapped signal
# ends wait early, so loop until Playwright has really exited.
wait "$playwright_pid"
test_exit_code=$?

while kill -0 "$playwright_pid" 2>/dev/null; do
  wait "$playwright_pid"
  test_exit_code=$?
done

trap - TERM INT

if [ "$test_exit_code" -ne 0 ]; then
  echo "playwright exited with $test_exit_code"
fi

./node_modules/.bin/allure generate "$RESULTS_DIR" --clean -o "$REPORT_DIR"

if [ ! -f "${REPORT_DIR}/index.html" ]; then
  echo "Error: ${REPORT_DIR}/index.html was not written; the CDP Portal will have no report" >&2
  [ "$test_exit_code" -eq 0 ] && test_exit_code=1
fi

if [ -n "${RESULTS_OUTPUT_S3_PATH:-}" ]; then
  if aws ${S3_ENDPOINT:+--endpoint-url=$S3_ENDPOINT} \
    s3 cp --quiet "$REPORT_DIR" "$RESULTS_OUTPUT_S3_PATH" --recursive; then
    echo "Results published to $RESULTS_OUTPUT_S3_PATH"
  else
    echo "Error: publishing results to $RESULTS_OUTPUT_S3_PATH failed" >&2
    [ "$test_exit_code" -eq 0 ] && test_exit_code=1
  fi
else
  echo "RESULTS_OUTPUT_S3_PATH is not set; skipping publish"
fi

exit "$test_exit_code"
