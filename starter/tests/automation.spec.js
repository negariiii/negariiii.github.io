const { test: base, expect } = require('@playwright/test');
const { AutomationPage } = require('../pages/automation');

const test = base.extend({
  automation: async ({ page }, use) => {
    const automation = new AutomationPage(page);
    await automation.open();
    await use(automation);
  }
});

test('saves a synthetic contact', async ({ automation }) => {
  await automation.saveContact('tester@example.com', 'tester');
  await expect(automation.status).toContainText('saved as tester');
});

test('rejects invalid email', async ({ automation }) => {
  await automation.saveContact('invalid', 'tester');
  await expect(automation.status).toBeEmpty();
  expect(await automation.email.evaluate((input) => input.validity.typeMismatch)).toBe(true);
});

test('waits for the table and navigates to page 2', async ({ automation, page }) => {
  await page.getByTestId('load-data').click();
  await expect(automation.tableStatus).toContainText('Page 1 of 3');
  await page.getByTestId('next-page').click();
  await expect(page.getByRole('cell', { name: 'QA-103' })).toBeVisible();
});
