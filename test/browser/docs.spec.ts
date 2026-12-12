import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('bilingual search, deep links, and the live slider', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: '组件目录' })).toBeVisible();
  await page.keyboard.press('Control+k');
  const search = page.getByRole('searchbox', { name: '搜索组件' });
  await expect(search).toBeFocused();
  await search.fill('滑块');
  await search.dispatchEvent('keydown', { key: 'Enter', isComposing: true, bubbles: true });
  await expect(page).not.toHaveURL(/#\/components\/slider$/);
  await search.press('Enter');
  await expect(page).toHaveURL(/#\/components\/slider$/);
  await page.reload();
  const preview = page.getByRole('slider', { name: '预览字号' });
  await preview.press('ArrowRight');
  await expect(preview).toHaveValue('17');
  await expect(page.getByText('17 px', { exact: true })).toBeVisible();
  await page.getByText('禁用', { exact: true }).click();
  await expect(preview).toBeDisabled();
  await page.getByRole('link', { name: '组件文档', exact: true }).click();
  await expect(page.getByRole('heading', { name: '组件目录', exact: true })).toBeVisible();
  await search.fill('Slider');
  await search.press('Enter');
  await expect(page).toHaveURL(/#\/components\/slider$/);
  await search.fill('下拉框');
  await expect(page.getByRole('navigation', { name: '组件目录' }).getByRole('link', { name: 'Select 下拉选择' })).toBeVisible();
  await search.fill('无匹配词');
  await expect(page.getByText('暂无匹配')).toBeVisible();
});

test('parameters update the demo, code, and clipboard', async ({ page, context }, testInfo) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/#/components/button');
  await page.getByRole('combobox', { name: '样式' }).click();
  await page.getByRole('listbox').getByRole('option', { name: 'danger', exact: true }).click();
  const button = page.getByRole('button', { name: '保存设置' });
  await expect(button).toHaveAttribute('data-variant', 'danger');
  await page.getByRole('button', { name: '复制代码' }).click();
  await expect(page.getByText('已复制', { exact: true })).toBeVisible();
  const clip = await page.evaluate(() => navigator.clipboard.readText());
  expect(clip).toContain("from 'wild-ui';");
  expect(clip).toContain("import 'wild-ui/styles.css';");
  expect(clip).toContain('variant="danger"');
  expect(clip).toContain('<Theme scheme="light" wildness="wild">');
  await page.getByText('加载中', { exact: true }).click();
  await expect(button).toBeDisabled();
  await page.getByRole('button', { name: '重置参数' }).click();
  await expect(button).toBeEnabled();
  expect((await new AxeBuilder({ page }).analyze()).violations.map(v => v.id)).toEqual([]);
  const controlsBox = await page.getByRole('combobox', { name: '样式' }).boundingBox();
  const previewBox = await page.getByRole('region', { name: '交互预览' }).boundingBox();
  expect(controlsBox!.x + controlsBox!.width).toBeLessThan(previewBox!.x + previewBox!.width);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: testInfo.outputPath('docs-button.png'), fullPage: true });
});

test('all component references and the old scene route stay available', async ({ page }, testInfo) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: '组件目录', exact: true })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('docs-overview.png'), fullPage: true });
  const urls = await page.locator('section[aria-labelledby=catalog-heading] .docs-tiles a').evaluateAll(links => links.map(link => (link as HTMLAnchorElement).href));
  expect(urls.length).toBeGreaterThanOrEqual(20);
  expect(new Set(urls).size).toBe(urls.length);
  expect(urls.some(url => url.endsWith('/components/data-table'))).toBe(true);
  for (const url of urls) {
    await page.goto(url);
    await expect(page.getByRole('region', { name: '交互预览' })).toBeVisible();
    await expect(page.getByRole('heading', { name: '常用参数' })).toBeVisible();
  }
  await page.getByRole('link', { name: '场景', exact: true }).click();
  await expect(page.getByRole('group', { name: '演示场景' })).toBeVisible();
  await page.getByRole('link', { name: '组件文档', exact: true }).click();
  await expect(page.getByRole('heading', { name: '组件目录' })).toBeVisible();
});

test('mobile component navigation, themed select, and dark wild theme', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/');
  await page.getByRole('button', { name: '展开组件目录' }).click();
  await page.getByRole('navigation', { name: '组件目录' }).getByRole('link', { name: 'Select 下拉选择' }).click();
  await page.getByText('暗色', { exact: true }).click();
  await expect(page.getByRole('combobox', { name: '视觉强度' })).toHaveText('狂野');
  const control = page.getByRole('combobox', { name: '统计周期', exact: true });
  await control.click();
  await page.getByRole('listbox').getByRole('option', { name: '每月' }).click();
  await expect(control).toHaveText('每月');
  await expect(page.locator('[data-rw-theme]')).toHaveAttribute('data-rw-theme', 'dark');
  await expect(page.locator('[data-rw-theme]')).toHaveAttribute('data-rw-wildness', 'wild');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
  expect((await new AxeBuilder({ page }).analyze()).violations.map(v => v.id)).toEqual([]);
  await page.screenshot({ path: testInfo.outputPath('docs-dark-mobile.png'), fullPage: true });
});

test('initial Wild preview separates recessed controls from raised keycaps', async ({ page }, testInfo) => {
  await page.goto('/#/components/select');
  const mode = page.getByRole('combobox', { name: '视觉强度' });
  await expect(mode).toHaveText('狂野');
  const select = page.getByRole('combobox', { name: '统计周期', exact: true });
  await expect(select).toHaveCSS('box-shadow', /0px 3px 0px.*inset/);
  const arrow = await page.getByRole('region', { name: '交互预览' }).locator('.rw-select-arrow').boundingBox();
  const well = await select.boundingBox();
  expect(arrow!.y + arrow!.height).toBeLessThan(well!.y + well!.height);
  await select.press('Tab');
  await select.focus();
  await expect(select).toHaveCSS('outline-width', '2px');
  await mode.click();
  await page.getByRole('listbox').getByRole('option', { name: '标准', exact: true }).click();
  await expect(select).toHaveCSS('border-top-width', '1px');
  await mode.click();
  await page.getByRole('listbox').getByRole('option', { name: '狂野', exact: true }).click();
  await expect(select).toHaveCSS('border-top-width', '2px');
  await page.goto('/#/components/text-field');
  const field = page.getByRole('textbox', { name: '项目名称' });
  await expect(field).toHaveCSS('box-shadow', /2px 3px.*inset/);
  await page.goto('/#/components/switch');
  const track = page.getByRole('region', { name: '交互预览' }).locator('.rw-switch-track');
  await expect(track).toHaveCSS('box-shadow', /0px 2px 3px 0px inset/);
  const keycap = await track.evaluate(node => getComputedStyle(node, '::after').boxShadow);
  expect(keycap).toMatch(/inset.*0px 2px 0px/);
  await mode.click();
  await page.getByRole('listbox').getByRole('option', { name: '克制', exact: true }).click();
  await expect(track).toHaveCSS('box-shadow', 'none');
  await page.goto('/#/examples');
  await expect(page.getByRole('radio', { name: '狂野' })).toBeChecked();
  await page.getByRole('radio', { name: '表单台' }).press('Space');
  await expect(page.getByRole('slider', { name: '预览字号' })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('wild-form-kit.png'), fullPage: true, animations: 'disabled' });
});


test('skeleton sweeps twice, can be replayed, and honours reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference', forcedColors: 'none' });
  await page.goto('/#/components/skeleton');
  const skeleton = page.locator('.skeleton-sample .rw-skeleton').first();
  const sweep = () => skeleton.evaluate(node => {
    const style = getComputedStyle(node, '::after');
    return [style.animationName, style.animationIterationCount, style.opacity];
  });
  expect((await sweep()).slice(0, 2)).toEqual(['rw-skeleton-sweep', '2']);
  await expect.poll(() => skeleton.evaluate(node => node.getAnimations({ subtree: true }).length), { timeout: 5000 }).toBe(0);
  expect((await sweep())[2]).toBe('0');
  await page.getByRole('button', { name: '重播加载动效' }).click();
  expect(await skeleton.evaluate(node => node.getAnimations({ subtree: true }).length)).toBe(1);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  expect((await sweep())[0]).toBe('none');
  await page.emulateMedia({ reducedMotion: 'no-preference', forcedColors: 'active' });
  expect((await sweep())[0]).toBe('none');
});
test('documentation actions share ceramic depth and do not move with reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const primary = page.getByRole('link', { name: /试用 Button/ });
  const secondary = page.getByRole('link', { name: /浏览四个场景/ });
  const tile = page.locator('section[aria-labelledby=catalog-heading] a[href="#/components/button"]');
  for (const control of [primary, secondary]) {
    await expect(control).toHaveCSS('box-shadow', /0px 4px 0px/);
  }
  await expect(tile).toHaveCSS('box-shadow', /0px 3px 0px/);
  await expect(primary).toHaveCSS('color', 'rgb(255, 249, 241)');
  const key = page.getByRole('button', { name: '试按键帽' });
  await key.hover();
  await expect(key).toHaveCSS('transform', 'matrix(1, 0, 0, 1, 0, -1.5)');
  await expect(key).toHaveCSS('box-shadow', /0px 6px 0px/);
  await page.mouse.down();
  await expect(key).toHaveCSS('transform', 'matrix(0.972, 0, 0, 0.972, 0, 4)');
  // Capture the release before a slow round trip can outlast the CSS transition.
  const release = await key.evaluateHandle(node => {
    const sample = { y: Number.NaN };
    node.ownerDocument.addEventListener('click', () => {
      const transition = node.getAnimations().find(animation => animation instanceof CSSTransition && animation.transitionProperty === 'transform');
      if (!transition) return;
      transition.pause();
      transition.currentTime = 90;
      sample.y = new DOMMatrixReadOnly(getComputedStyle(node).transform).m42;
      transition.finish();
    }, { once: true });
    return sample;
  });
  await page.mouse.up();
  expect(await release.evaluate(sample => sample.y)).toBeLessThan(-1.5);
  await release.dispose();
  await expect(page.getByText('已试按 1 次')).toBeVisible();
  // Inspect the animation in the same click dispatch, after React has handled the key.
  const press = await key.evaluateHandle(node => {
    const observation = { animated: false };
    node.ownerDocument.addEventListener('click', event => {
      observation.animated = event.detail === 0 && node.getAnimations().some(animation => animation.id === 'rw-keyboard-press');
    }, { once: true });
    return observation;
  });
  await key.press('Enter');
  expect(await press.evaluate(result => result.animated)).toBe(true);
  await press.dispose();
  await expect(page.getByText('已试按 2 次')).toBeVisible();
  await tile.focus();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  await expect(tile).toBeFocused();
  await expect(tile).toHaveCSS('outline-color', 'rgb(165, 44, 30)');
  await tile.hover();
  await page.mouse.down();
  await expect(tile).toHaveCSS('transform', 'matrix(1, 0, 0, 1, 0, 1.5)');
  await expect(tile).toHaveCSS('box-shadow', /inset/);
  await page.mouse.move(2, 2);
  await page.mouse.up();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await tile.hover();
  await page.mouse.down();
  await expect(tile).toHaveCSS('transform', 'none');
  await expect(tile).toHaveCSS('box-shadow', /inset/);
  await page.mouse.move(2, 2);
  await page.mouse.up();
  await tile.press('Enter');
  await expect(page).toHaveURL(/#\/components\/button$/);
});

test('new business components are searchable and have independent interactive docs', async ({ page }) => {
  await page.goto('/');
  const search = page.getByRole('searchbox', { name: '搜索组件' });
  await search.fill('下拉菜单');
  await search.press('Enter');
  await expect(page).toHaveURL(/#\/components\/dropdown-menu$/);
  await page.goto('/');
  await search.fill('下拉选择');
  await search.press('Enter');
  await expect(page).toHaveURL(/#\/components\/select$/);
  await page.goto('/');
  await search.fill('轻提示');
  await search.press('Enter');
  await expect(page).toHaveURL(/#\/components\/toast$/);
  await page.getByRole('button', { name: '显示通知' }).click();
  await expect(page.getByText('已保存预设', { exact: true })).toBeVisible();
  const snippet = page.locator('pre');
  await expect(snippet).toContainText("import { Theme, Toast, Button, useToast }");
  await expect(snippet).toContainText('function NotifyButton()');

  await page.goto('/#/components/dialog');
  const trigger = page.getByRole('button', { name: '打开确认框' });
  await trigger.click();
  await expect(page.getByRole('dialog', { name: '归档预设？' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();

  await page.goto('/#/components/dropdown-menu');
  await page.getByRole('button', { name: '更多操作' }).press('ArrowDown');
  await expect(page.getByRole('menuitem', { name: '复制预设' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByText('已选择复制。', { exact: true })).toBeVisible();

  await page.goto('/#/components/field');
  await page.getByText('错误状态', { exact: true }).click();
  await expect(page.getByRole('textbox', { name: '预设名称' })).toHaveAccessibleDescription('例如：素材清单 请输入预设名称。');
  await page.getByRole('link', { name: '组件文档', exact: true }).click();
  await page.getByRole('link', { name: /试用预设工作台/ }).click();
  await expect(page.getByRole('heading', { name: '预设工作台' })).toBeVisible();
});

test('advanced export controls compose inside a responsive drawer', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 780 });
  await page.goto('/');
  const search = page.getByRole('searchbox', { name: '搜索组件' });
  await search.fill('抽屉');
  await search.press('Enter');
  await expect(page).toHaveURL(/#\/components\/drawer$/);
  const trigger = page.getByRole('button', { name: '打开导出抽屉' });
  await trigger.click();
  const drawer = page.getByRole('dialog', { name: '导出任务' });
  await expect(drawer).toBeVisible();
  await expect.poll(async () => {
    const bounds = await drawer.boundingBox();
    return bounds ? bounds.y + bounds.height : -1;
  }).toBeCloseTo(780, 0);
  const input = drawer.getByRole('combobox', { name: '导出格式' });
  await input.fill('zzzz');
  await expect(page.getByText('没有匹配的格式')).toBeVisible();
  await input.fill('mark');
  await expect(page.getByRole('option')).toHaveCount(1);
  await input.press('ArrowDown');
  await input.press('Enter');
  await expect(input).toHaveValue('Markdown');
  const progress = drawer.getByRole('progressbar', { name: '导出进度' });
  await expect(progress).toHaveAttribute('aria-valuenow', '30');
  await drawer.getByRole('button', { name: '模拟准备' }).click();
  expect(await progress.getAttribute('aria-valuenow')).toBeNull();
  await drawer.getByRole('button', { name: '推进进度' }).click();
  await expect(progress).toHaveAttribute('aria-valuenow', '0');
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
});

test('Select documents themed, searchable, and batch choices on the same page', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 780 });
  await page.goto('/#/components/select');
  await page.getByRole('combobox', { name: '统计周期', exact: true }).click();
  await page.getByRole('listbox').getByRole('option', { name: '每月', exact: true }).click();
  await expect(page.locator('select')).toHaveCount(0);
  const project = page.getByRole('combobox', { name: '目标项目' });
  await project.fill('无匹配示例');
  await expect(page.getByText('没有匹配的项目')).toBeVisible();
  await project.fill('画布');
  await expect(page.getByRole('option')).toHaveCount(1);
  await project.press('ArrowDown');
  await project.press('Enter');
  await expect(project).toHaveValue('画布 · 素材管理');

  const formats = page.getByRole('combobox', { name: '批量导出格式' });
  await formats.fill('PDF');
  await expect(page.getByRole('option', { name: 'PDF', exact: true })).toHaveAttribute('aria-disabled', 'true');
  await formats.fill('Markdown');
  await page.getByRole('option', { name: 'Markdown', exact: true }).click();
  await formats.fill('JSON');
  await page.getByRole('option', { name: 'JSON', exact: true }).click();
  await page.getByRole('button', { name: '查看表单提交值' }).click();
  await expect(page.getByText('提交值：md、json')).toBeVisible();
  await formats.fill('TXT');
  await page.getByRole('option', { name: '纯文本 TXT', exact: true }).click();
  await expect(formats).toHaveAttribute('placeholder', '已选全部可用格式');
  const toggle = page.getByRole('button', { name: '展开格式选项' });
  await toggle.click();
  await expect(page.getByRole('option', { name: 'JSON', exact: true })).toHaveAttribute('aria-selected', 'true');
  const frame = await formats.locator('xpath=ancestor::div[contains(@class,"rw-combobox-group")]').boundingBox();
  const menu = await page.getByRole('listbox').boundingBox();
  expect(Math.abs(frame!.width - menu!.width)).toBeLessThan(15);
  await formats.press('Escape');
  await page.getByRole('button', { name: '移除 纯文本 TXT' }).click();
  await page.getByRole('button', { name: '移除 Markdown' }).click();
  await page.getByRole('button', { name: '查看表单提交值' }).click();
  await expect(page.getByText('提交值：json')).toBeVisible();
  expect(await page.locator('body').evaluate(el => el.scrollWidth)).toBeLessThanOrEqual(390);
});

test('the themed short Select keeps its menu aligned and inherits the theme', async ({ page }) => {
  await page.goto('/#/components/select');
  const trigger = page.getByRole('combobox', {name: '统计周期', exact: true});
  await trigger.press('Enter');
  const list = page.getByRole('listbox');
  await expect(list).toBeVisible();
  const popup = page.locator('.rw-themed-select-popup');
  const frame = await trigger.boundingBox();
  const panel = await popup.boundingBox();
  expect(Math.abs(frame!.width - panel!.width)).toBeLessThan(2);
  await expect(list.getByRole('option', { name: '每周' })).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(trigger).toHaveText('每月');
  await expect(trigger).toBeFocused();
  await expect(popup).not.toBeVisible();
  await page.getByText('暗色', { exact: true }).click();
  await trigger.click();
  await expect(popup).toBeVisible();
  expect(await popup.evaluate(el => Boolean(el.closest('[data-rw-theme="dark"]')))).toBe(true);
  await page.keyboard.press('Escape');
  await expect(list).not.toBeVisible();
  await expect(trigger).toHaveText('每月');
});

test('dropdown motion stays short and reduced motion is immediate', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/#/components/select');
  const trigger = page.getByRole('combobox', { name: '统计周期', exact: true });
  const popup = page.locator('.rw-themed-select-popup');
  await trigger.press('Enter');
  await expect(popup).toBeVisible();
  await expect(popup).toHaveCSS('transition-duration', '0.15s, 0.15s');
  await expect(popup).toHaveCSS('opacity', '1');
  await page.keyboard.press('Escape');
  await expect(popup).not.toBeVisible();
  await expect(trigger).toBeFocused();

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await trigger.press('Enter');
  await expect(popup).toHaveCSS('transition-duration', '0s');
  await expect(popup).toHaveCSS('transform', 'none');
  await expect(popup.locator('.rw-themed-select-indicator')).toHaveCSS('animation-name', 'none');
  await page.keyboard.press('Escape');
  await expect(popup).not.toBeVisible();

  await page.getByRole('button', { name: '展开格式选项' }).click();
  const multi = page.locator('.rw-combobox').filter({ has: page.getByRole('option', { name: 'Markdown', exact: true }) });
  await expect(multi).toBeVisible();
  await expect(multi).toHaveCSS('transition-duration', '0s');
});

test('wild Segmented raises only the selection without moving the hit targets', async ({page}) => {
  await page.setViewportSize({width:390,height:800});
  await page.goto('/#/components/segmented');
  const stage=page.locator('.specimen-stage');
  const checked=stage.locator('.rw-segment-input:checked');
  const unchecked=stage.locator('.rw-segment-input:not(:checked):not(:disabled)').first();
  const track=stage.locator('.rw-segmented-track');
  await expect(track).toHaveCSS('padding-left','3px');
  // Read both rectangles in one frame, including while the page scrolls into view.
  const geometry = (input: Element) => {
    const face = input.nextElementSibling!.getBoundingClientRect();
    const rail = input.closest('.rw-segmented-track')!.getBoundingClientRect();
    return { width: face.width, height: face.height, x: face.x - rail.x, y: face.y - rail.y };
  };
  const before=await unchecked.evaluate(geometry);
  const plate=(e: Element)=>getComputedStyle(e.nextElementSibling!, '::before').boxShadow;
  const raised=await checked.evaluate(plate);
  const sunk=await unchecked.evaluate(plate);
  expect(raised).not.toBe(sunk);
  expect(raised).toContain('inset');
  expect(sunk).toBe('none');
  await expect(track).toHaveCSS('box-shadow', /inset/);
  const firstValue=await unchecked.getAttribute('value');
  await unchecked.locator('xpath=..').click();
  await expect(checked).toHaveValue(firstValue!);
  expect(await checked.evaluate(e=>getComputedStyle(e.nextElementSibling!, '::before').animationName)).toBe('rw-segment-seat');
  const after=await checked.evaluate(geometry);
  expect(after.width).toBe(before.width);
  expect(after.height).toBe(before.height);
  expect(after.x).toBeCloseTo(before.x,1);
  expect(after.y).toBeCloseTo(before.y,1);
  await checked.focus();
  await page.keyboard.press('ArrowRight');
  await expect(checked).not.toHaveValue(firstValue!);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  expect(await checked.evaluate(e=>getComputedStyle(e.nextElementSibling!, '::before').animationName)).toBe('none');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test('wild switch slides, stops without overshoot, and respects motion preferences', async ({page}) => {
  await page.goto('/#/components/switch');
  const stage = page.locator('.specimen-stage');
  const toggle = stage.getByRole('switch',{name:'接收更新通知'});
  const track = stage.locator('.rw-switch-track');
  const thumb = () => track.evaluate(e => {
    const s = getComputedStyle(e,'::after');
    return {pos:parseFloat(s.insetInlineStart), transition:s.transitionProperty, animation:s.animationName, shadow:s.boxShadow};
  });
  await expect(toggle).not.toBeChecked();
  const start=await thumb();
  expect(start.shadow).toContain('inset');
  expect(start.transition).toBe('inset-inline-start');
  expect(start.animation).toBe('none');
  await toggle.press('Space');
  await expect(toggle).toBeChecked();
  expect((await thumb()).animation).toBe('rw-switch-contact-on');
  await expect.poll(async ()=>(await thumb()).pos).toBeGreaterThan(start.pos+15);
  await toggle.press('Space');
  await expect(toggle).not.toBeChecked();
  expect((await thumb()).animation).toBe('rw-switch-contact-off');
  await expect.poll(async ()=>(await thumb()).pos).toBe(start.pos);
  await page.emulateMedia({reducedMotion:'reduce'});
  await toggle.press('Space');
  await expect(toggle).toBeChecked();
  expect((await thumb()).animation).toBe('none');
  expect((await thumb()).transition).not.toBe('inset-inline-start');
  expect((await thumb()).pos).toBeGreaterThan(start.pos+15);
  await page.emulateMedia({reducedMotion:'no-preference', forcedColors:'active'});
  await toggle.press('Space');
  expect((await thumb()).animation).toBe('none');
  await expect(track).toHaveCSS('outline-style','solid');
});
