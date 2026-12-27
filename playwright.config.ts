import { delimiter, resolve } from 'path';
import { defineConfig } from '@playwright/test';

const PORT = 4029;

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  workers: 3,
  timeout: 30_000,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    // Set PLAYWRIGHT_CHANNEL=chrome to use an installed Chrome.
    channel: process.env.PLAYWRIGHT_CHANNEL,
    trace: 'retain-on-failure',
  },
  webServer: {
    command: `exec node node_modules/next/dist/bin/next start -H 127.0.0.1 -p ${PORT}`,
    // Lets the server delete its temporary files.
    gracefulShutdown: { signal: 'SIGTERM', timeout: 5000 },
    url: `http://127.0.0.1:${PORT}/api/health`,
    env: {
      PATH: `${resolve('e2e/fake-bin')}${delimiter}${process.env.PATH}`,
      MAX_CONCURRENT_CLIPS: '6',
    },
  },
});
