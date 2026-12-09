# syntax=docker/dockerfile:1.12@sha256:93bfd3b68c109427185cd78b4779fc82b484b0b7618e36d0f104d4d801e66d25 # 1.12: COPY --chmod

# Noble no longer packages the AWS CLI, and the installer zip is per-arch; the
# official image is multi-arch, so its self-contained install is copied out.
FROM amazon/aws-cli:2.43.2@sha256:a78e90514d530c381797ce712a684c3213a0ef12b984837891041aa35766fd49 AS aws-cli

# Must match @playwright/test in package.json: the pull request check fails
# if they differ.
FROM mcr.microsoft.com/playwright:v1.65.2-noble@sha256:d25b33f3d4d72b7cdc149823ebe8ced8df5d9cd2ceb543cfc92e1bfac071d2e5

# Root: pwuser can't write to compose's bind-mounted report folders.
USER root

# Java runs the Allure report generator.
RUN apt-get update -qq \
  && apt-get install -qqy --no-install-recommends \
    openjdk-17-jre-headless tini tzdata \
  && rm -rf /var/lib/apt/lists/*

COPY --from=aws-cli /usr/local/aws-cli /usr/local/aws-cli
RUN ln -s /usr/local/aws-cli/v2/current/bin/aws /usr/local/bin/aws \
  && aws --version

ENV TZ=Europe/London

WORKDIR /app

# Dependencies first, so editing a test doesn't reinstall them.
COPY package.json package-lock.json .npmrc ./
RUN npm ci --omit=dev

COPY --chmod=755 entrypoint.sh ./
COPY playwright.config.js ./
COPY tests/ ./tests/

# No -g: the shell would die with Playwright, before publishing the report.
ENTRYPOINT [ "/usr/bin/tini", "--", "/app/entrypoint.sh" ]
