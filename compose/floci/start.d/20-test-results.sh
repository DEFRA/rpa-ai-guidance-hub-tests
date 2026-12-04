#!/bin/bash

# Where the journey and perf suites publish their reports, as they do to the
# RESULTS_OUTPUT_S3_PATH CDP gives them. Each run writes under its own RUN_ID
# prefix.
aws s3 mb --endpoint-url=http://localhost:4566 s3://test-results || true
