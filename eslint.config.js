import playwright from 'eslint-plugin-playwright'
import neostandard from 'neostandard'

// ESLint only reads a default export from its config file
export default [
  ...neostandard({
    ignores: [
      'allure-results/**',
      'allure-report/**',
      'test-results/**',
      'playwright/**'
    ]
  }),
  {
    ...playwright.configs['flat/recommended'],
    files: ['tests/e2e/**'],
    rules: {
      ...playwright.configs['flat/recommended'].rules,
      'playwright/missing-playwright-await': 'error',
      'playwright/no-wait-for-timeout': 'error',
      'playwright/no-networkidle': 'error',
      'playwright/no-force-option': 'error',
      'playwright/no-element-handle': 'error',
      'playwright/no-eval': 'error',
      'playwright/prefer-web-first-assertions': 'error',
      'playwright/no-conditional-in-test': 'error',
      'playwright/no-focused-test': 'error',
      'playwright/valid-title': 'error',
      // Shared checks that hold a test's assertions
      'playwright/expect-expect': ['warn', {
        assertFunctionNames: ['checkErrorState', 'checkPage']
      }]
    }
  }
]
