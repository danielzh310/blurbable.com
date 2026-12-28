import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default defineConfig(
  globalIgnores([
    '**/dist/**',
    '**/build/**',
    '**/.vercel/**',
    '.repo-transfer/**',
    'apps/landing/public/demo/**', // Snapshot of apps/web.
    'apps/web/shared/icons.js', // Generated from Lucide.
  ]),
  js.configs.recommended,
  {
    files: ['apps/landing/**/*.{ts,tsx}'],
    extends: [tseslint.configs.recommended],
  },
  {
    files: ['apps/landing/src/**/*.{ts,tsx}'],
    plugins: { 'react-hooks': reactHooks },
    rules: {
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'error',
    },
  },
  {
    files: ['apps/web/**/*.js', 'apps/landing/public/*.js'],
    languageOptions: { globals: globals.browser },
  },
  {
    files: [
      '**/*.{mjs,cjs}',
      'apps/landing/{api,server,scripts}/**/*.{ts,tsx}',
    ],
    languageOptions: { globals: globals.node },
  },
  // The first three scripts run in order before the demo's module entry.
  {
    files: [
      'apps/web/data/zone-points.js',
      'apps/web/shell/{daylight,theme}.js',
    ],
    languageOptions: { sourceType: 'script' },
  },
  {
    files: ['apps/web/shell/daylight.js'],
    languageOptions: { globals: { zonePoints: 'readonly' } },
  },
  {
    files: ['apps/web/shell/theme.js'],
    languageOptions: {
      globals: { isDaylight: 'readonly', timeZonePoint: 'readonly' },
    },
  },
  {
    files: ['apps/web/features/settings/appearance.js'],
    languageOptions: {
      globals: { savedAppearance: 'readonly', applyTheme: 'readonly' },
    },
  },
);
