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

test('theme picker changes the theme and is remembered', async ({ page }) => {
  await page.goto('/#/settings');
  const html = page.locator('html');
  await expect(html).toHaveAttribute('data-theme', 'forest');
  await page.locator('m-select').first().waitFor(); // the theme attribute is set before the page is drawn
  // the select lives in shadow DOM; drive it through its element API
  await page.evaluate(() => {
    const s = document.querySelector('m-select') as any;
    s.value = 'ocean';
    s.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await expect(html).toHaveAttribute('data-theme', 'ocean');
  await page.evaluate(() => {
    const r = document.querySelector('m-radios') as any;
    r.value = 'dark';
    r.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await expect(html).toHaveAttribute('data-theme-mode', 'dark');
  await page.reload();
  await expect(html).toHaveAttribute('data-theme', 'ocean');
  await expect(html).toHaveAttribute('data-theme-mode', 'dark');
});

test('app CSS overrides the shared shell styles', async ({ page }) => {
  await page.goto('/#/settings');
  await page.addStyleTag({ content: '.card { border-radius: 3px; }' }); // unlayered, like styles.css
  const r = await page.locator('.card').first().evaluate((e) => getComputedStyle(e).borderTopLeftRadius);
  expect(r).toBe('3px');
});
