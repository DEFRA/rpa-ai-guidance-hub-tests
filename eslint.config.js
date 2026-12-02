import neostandard from 'neostandard'

// ESLint only reads a default export from its config file
export default neostandard({
  ignores: ['allure-results/**', 'allure-report/**', 'test-results/**']
})
