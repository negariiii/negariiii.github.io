const { defineConfig } = require('@playwright/test');

module.exports = defineConfig({
  testDir: './tests',
  use: {
    baseURL: process.env.PLAYGROUND_URL || 'https://negariiii.github.io',
    channel: process.env.PLAYGROUND_BROWSER_CHANNEL || undefined,
    trace: 'retain-on-failure'
  }
});
