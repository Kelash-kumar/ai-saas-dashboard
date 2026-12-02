import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTypescript from 'eslint-config-next/typescript';

export default defineConfig([
    ...nextVitals,
    ...nextTypescript,
    { rules: { '@typescript-eslint/no-explicit-any': 'error', 'no-eval': 'error', 'no-implied-eval': 'error', 'no-new-func': 'error' } },
    globalIgnores(['.next/**', '.local/**', 'docs/reference/**', 'components/icon/**', 'public/**', 'playwright-report/**', 'test-results/**', 'next-env.d.ts']),
]);
