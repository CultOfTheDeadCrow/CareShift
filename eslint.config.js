import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  globalIgnores(['dist', 'pb_data']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      globals: globals.browser,
    },
  },
  {
    // The api/client.ts seam (D-04): the PocketBase SDK is only ever
    // imported in src/api/client.ts. Every other file under src/ must go
    // through the functions exported from src/api/ instead.
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/api/client.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'pocketbase',
              message:
                'The PocketBase SDK is only permitted in src/api/client.ts (D-04) — add a function to src/api/ instead of importing it here.',
            },
          ],
        },
      ],
    },
  },
])
