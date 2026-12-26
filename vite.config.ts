import { defineConfig, lazyPlugins } from 'vite-plus';
import react from '@vitejs/plugin-react';

const learnBase = process.env.LEARN_BASE === '1' ? '/learn/' : '/';

export default defineConfig({
  base: learnBase,
  staged: {
    '*': 'vp check --fix',
  },
  fmt: {
    ignorePatterns: ['dist', 'node_modules'],
    singleQuote: true,
  },
  lint: {
    plugins: ['react', 'typescript', 'unicorn', 'oxc'],
    ignorePatterns: ['dist', 'node_modules'],
    options: {
      typeAware: true,
      typeCheck: false,
    },
    rules: {
      'vite-plus/prefer-vite-plus-imports': 'error',
    },
    jsPlugins: [
      {
        name: 'vite-plus',
        specifier: 'vite-plus/oxlint-plugin',
      },
    ],
  },
  plugins: lazyPlugins(() => [react()]),
  server: {
    port: 5173,
    open: false,
  },
  build: {
    sourcemap: true,
  },
});
