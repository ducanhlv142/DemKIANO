import js from '@eslint/js';
import ts from 'typescript-eslint';
import hooks from 'eslint-plugin-react-hooks';
export default ts.config({ ignores: ['vendor/**', 'public/pdfjs/**', 'dist*', 'node_modules', 'test-results', 'playwright-report'] }, js.configs.recommended, ...ts.configs.strict,
  { plugins: { 'react-hooks': hooks }, rules: { 'react-hooks/rules-of-hooks': 'error', 'react-hooks/exhaustive-deps': 'error', '@typescript-eslint/no-non-null-assertion': 'off' } },
  { files: ['scripts/**', 'omr/**', 'tests/fixtures/**', 'tests/windows/**', 'tests/web/**', 'tools/**'], rules: { 'no-undef': 'off' } });
