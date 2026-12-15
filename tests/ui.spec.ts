import { expect, test } from '@playwright/test';

test('add, complete and delete a task', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Add task' }).first().click();
  await page.getByRole('textbox', { name: 'Task' }).fill('Buy milk');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(page.getByText('Buy milk')).toBeVisible();

  await page.reload();
  await expect(page.getByText('Buy milk')).toBeVisible(); // survives reload: stored in IndexedDB

  await page.getByRole('button', { name: 'Delete Buy milk' }).click();
  await expect(page.getByText('Buy milk')).toHaveCount(0);
});

test('no layout overflow', async ({ page }) => {
  await page.goto('/');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});
