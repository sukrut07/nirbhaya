import { defineConfig } from '@playwright/test';

const origin = 'http://127.0.0.1:4174';

export default defineConfig({
  testDir: './browser-tests',
  use: { baseURL: origin, screenshot: 'only-on-failure' },
  outputDir: 'artifacts/browser-output',
  reporter: [['list'], ['json', { outputFile: 'artifacts/playwright.json' }]],
  webServer: {
    command: 'npm run start:prototype',
    url: origin + '/api/ready',
    env: { PORT: '4174', NODE_ENV: 'development', GEMINI_API_KEY: '', PROTOTYPE_FIRESTORE_PROJECT: '' },
    reuseExistingServer: false,
  },
});
