import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const baseConfig = require('./packages/eslint-config/base.js');

export default [
  ...baseConfig,
  {
    ignores: [
      '**/node_modules/**',
      '**/dist/**',
      '**/.next/**',
      '**/coverage/**',
      '**/build/**',
    ],
  },
];
