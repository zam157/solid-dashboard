import { defineConfig } from 'oxlint'
import solidV2 from 'eslint-plugin-solid/configs/v2'

export default defineConfig({
  options: { typeAware: true },
  jsPlugins: ['eslint-plugin-solid', '@stylistic/eslint-plugin'],
  ignorePatterns: ['**/*.gen.*', 'dist', 'file-routes.d.ts', 'solid-env.d.ts'],
  settings: solidV2.settings,
  rules: {
    ...solidV2.rules,
    'typescript/no-deprecated': 'error',
    '@stylistic/semi': ['error', 'never'],
  },
})
