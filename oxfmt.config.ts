import { defineConfig } from 'oxfmt'

export default defineConfig({
  semi: false,
  singleQuote: true,
  ignorePatterns: [
    '.agents/skills/**',
    'dist/**',
    'drizzle/**/snapshot.json',
    'file-routes.d.ts',
    'solid-env.d.ts',
    'pnpm-lock.yaml',
  ],
})
