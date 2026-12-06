import { defineConfig } from '@playwright/test';

const origin = 'http://127.0.0.1:4179';

export default defineConfig({
  testDir: './browser-tests-web',
  use: { baseURL: origin, screenshot: 'only-on-failure' },
  outputDir: 'artifacts/browser-web-output',
  reporter: [['list'], ['json', { outputFile: 'artifacts/playwright-web.json' }]],
  webServer: {
    command: 'node -e "require(\'./dist/app.js\').default.listen(4179, \'127.0.0.1\', () => console.log(\'WEB_READY\'))"',
    url: origin + '/api/ready',
    env: { NODE_ENV: 'production', GEMINI_API_KEY: '', PROTOTYPE_FIRESTORE_PROJECT: '' },
    reuseExistingServer: false,
  },
});
