import { defineConfig, devices } from '@playwright/test'

const baseURL = 'http://127.0.0.1:4173'
export default defineConfig({
  testDir: './e2e',
  globalSetup: './e2e/updateSetup.ts',
  testMatch: '**/*.e2e.ts',
  use: { baseURL, locale: 'en-US', trace: 'retain-on-failure' },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1366, height: 900 } } },
    { name: 'iPhone 13', use: { ...devices['iPhone 13'], browserName: 'chromium' } },
  ],
  webServer: { command: 'npm run preview -- --host 127.0.0.1 --port 4173 --strictPort', url: baseURL },
})
