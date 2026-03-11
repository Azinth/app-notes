import i18nextPlugin from 'eslint-plugin-i18next'
import tsParser from '@typescript-eslint/parser'

export default [
  {
    ...i18nextPlugin.configs['flat/recommended'],
    files: ['src/**/*.{ts,tsx,js,jsx}'],
    languageOptions: {
      parser: tsParser,
    },
  },
  {
    files: ['src/**/*.{ts,tsx,js,jsx}'],
    languageOptions: {
      parser: tsParser,
    },
    rules: {
      'i18next/no-literal-string': 'error',
    },
  },
]
