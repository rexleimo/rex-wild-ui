import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('switching locale and density preserves the page and search, with keyboard focus on reset', async ({ page }) => {
  const assets: string[] = [];
  page.on('request', r => { if (r.resourceType() === 'script') assets.push(r.url()); });
  await page.goto('/#/patterns/system');
  await expect(page.getByRole('heading', { name: '模型目录' })).toBeVisible();
  expect(assets.some(url => /\/(docs-app|demo-select|ai-workbench|model-admin)-/.test(url))).toBe(false);
  const search = page.getByRole('searchbox');
  const height = async () => search.evaluate(el => el.getBoundingClientRect().height);
  const normal = await height();
  await page.getByRole('button', { name: '下一页' }).press('Enter');
  await page.getByRole('radio', { name: '中文' }).press('ArrowRight');
  await expect(page.getByRole('button', { name: 'Page 2' })).toHaveAttribute('aria-current', 'page');
  await page.getByRole('radio', { name: 'Comfortable' }).press('ArrowRight');
  await expect(page.getByRole('region', { name: 'Model directory' })).toHaveAttribute('data-rw-density', 'compact');
  expect(await height()).toBeLessThan(normal);
  await search.fill('no match');
  await page.getByRole('radio', { name: 'English' }).press('ArrowLeft');
  await expect(search).toHaveValue('no match');
  await page.getByRole('button', { name: '清除筛选' }).press('Enter');
  await expect(search).toBeFocused();
  await expect(search).toHaveValue('');
  await expect(page.locator('pre')).toContainText('density="compact"');
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test('narrow system demo keeps controls and cards visible in English and dark mode', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 780 });
  await page.goto('/');
  await page.getByRole('link', { name: /设计系统.*模型目录/ }).click();
  await page.getByRole('radio', { name: 'English' }).press('Space');
  await page.getByRole('switch', { name: 'Dark mode' }).press('Space');
  await expect(page.getByRole('region', { name: 'Model directory' })).toHaveAttribute('data-responsive', 'cards');
  await expect(page.getByRole('button', { name: 'Next' })).toBeEnabled();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});
