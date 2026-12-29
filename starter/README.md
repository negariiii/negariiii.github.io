# Quality Playground Playwright starter

Run against the published Quality Playground or a local preview. The current public site must have the Automation Playground before using its default URL.

1. Install Node.js 20 or newer.
2. Run `npm install`.
3. Run `npx playwright install chromium`.
4. Run `npm test`.

To point tests at a local preview, first run `npm start` in the website repository. Then set `PLAYGROUND_URL` to `http://127.0.0.1:4173` in the terminal where you run the tests.

PowerShell: `$env:PLAYGROUND_URL = 'http://127.0.0.1:4173'; npm test`

Bash: `PLAYGROUND_URL=http://127.0.0.1:4173 npm test`

The page object is in pages/automation.js. The test-scoped fixture in tests/automation.spec.js opens a fresh playground page per test. The tests cover valid and invalid forms and asynchronous pagination.
