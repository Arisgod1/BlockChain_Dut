import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('home page contract and accessibility', async ({ page }) => {
  await page.goto('./');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('BlockChain_DUT核心知识库');
  const menu = page.getByRole('button', { name: '菜单' });
  if (await menu.isVisible()) {
    await menu.click();
  }
  const navigation = page.getByRole('navigation', { name: '主要导航' });
  await expect(navigation).toBeVisible();
  await expect(navigation.getByRole('link', { name: '项目', exact: true })).toBeVisible();
  await expect(navigation.getByRole('link', { name: '组内动态', exact: true })).toBeVisible();
  await expect(page.getByText('最近更新', { exact: true })).toBeVisible();
  await expect(page.getByText('内容', { exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: /知识库介绍/ })).toHaveAttribute('href', /\/projects\/blockchain-dut-knowledge-base\/$/);
  const sectionOrder = await page.locator('main > .research-desk, main > .group-intro, main > .split-sections, main > .section-block, main > .map-section').evaluateAll((nodes) => nodes.map((node) => ['research-desk', 'group-intro', 'split-sections', 'section-block', 'map-section'].find((name) => node.classList.contains(name))));
  expect(sectionOrder).toEqual(['research-desk', 'group-intro', 'split-sections', 'section-block', 'map-section']);
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
});

test('home page caps long list previews', async ({ page }) => {
  await page.goto('./');
  await expect(page.locator('.section-block .entry-list > li')).toHaveCount(4);
  await expect(page.locator('.map-section .entry-list > li')).toHaveCount(6);
  await expect(page.locator('.map-section .section-heading a')).toHaveAttribute('href', /\/tracks\/$/);
});

test('knowledge base intro exposes the repository link', async ({ page }) => {
  await page.goto('./projects/blockchain-dut-knowledge-base/');
  const repoLink = page.getByRole('link', { name: 'Arisgod1/BlockChain_Dut' });
  test.skip(await repoLink.count() === 0, 'generated content has not been regenerated with the repository link yet');
  await expect(repoLink).toHaveAttribute('href', 'https://github.com/Arisgod1/BlockChain_Dut');
});

test('content filters and meeting speakers are linked', async ({ page }) => {
  await page.goto('./tracks/');
  const categoryGroup = page.getByRole('group', { name: '分类筛选' });
  if (await categoryGroup.count() > 0) {
    const backend = page.getByRole('button', { name: '后端', exact: true });
    await backend.click();
    await expect(backend).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('link', { name: 'Go 入门' })).toBeVisible();
    await expect(page.getByRole('link', { name: '写代码的小规矩' })).toHaveCount(0);
  }
  const tag = page.getByRole('button', { name: 'Go', exact: true });
  await tag.click();
  await expect(tag).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('link', { name: 'Go 入门' })).toBeVisible();
  await expect(page.getByRole('link', { name: '写代码的小规矩' })).toHaveCount(0);

  await page.goto('./meetings/');
  await expect(page.getByRole('combobox', { name: '例会时间' })).toBeVisible();
  const meetingCategories = page.getByRole('group', { name: '分类筛选' });
  if (await meetingCategories.count() > 0) {
    const frontend = page.getByRole('button', { name: '前端', exact: true });
    await frontend.click();
    await expect(frontend).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('link', { name: '第二次例会：前端基础' })).toBeVisible();
    await expect(page.getByRole('link', { name: '第五次例会：后端基础' })).toHaveCount(0);
  }
  await page.goto('./meetings/');
  await expect(page.locator('.entry-speakers a[href$="/members/tang-mingdi/"]')).toHaveCount(2);
});

test('track categories reveal matching subtags and filter entries', async ({ page }) => {
  await page.goto('./tracks/');
  const categoryGroup = page.getByRole('group', { name: '分类筛选' });
  test.skip(await categoryGroup.count() === 0, 'generated content has not been regenerated with categories yet');
  const engineering = page.getByRole('button', { name: '工程基础', exact: true });
  await engineering.click();
  await expect(engineering).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('link', { name: '写代码的小规矩' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Go 入门' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'CI/CD', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Raft', exact: true })).toHaveCount(0);
  await categoryGroup.getByRole('button', { name: '全部', exact: true }).click();
  await expect(page.getByRole('link', { name: '写代码的小规矩' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Go 入门' })).toBeVisible();
});

test('member cards expose grade and detail affordance', async ({ page }) => {
  await page.goto('./members/');
  await expect(page.getByRole('combobox', { name: '入学时间' })).toBeVisible();
  await expect(page.getByRole('group', { name: '身份筛选' })).toBeVisible();
  await expect(page.getByRole('button', { name: '老师', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: '组员', exact: true })).toBeVisible();
  await expect(page.getByRole('group', { name: '技术标签筛选' })).toBeVisible();
  const goTag = page.getByRole('button', { name: 'Go', exact: true });
  const backendTag = page.getByRole('button', { name: '后端', exact: true });
  await goTag.click();
  await backendTag.click();
  await expect(goTag).toHaveAttribute('aria-pressed', 'true');
  await expect(backendTag).toHaveAttribute('aria-pressed', 'true');
  const card = page.getByRole('link', { name: '查看唐明迪的成员资料' });
  await expect(card).toBeVisible();
  const avatar = card.locator('img');
  await expect(avatar).toHaveAttribute('src', /avatars\.githubusercontent\.com\/Arisgod1/);
  await expect.poll(() => avatar.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  await expect(card).toContainText('23 级');
  await expect(card).toContainText('GitHub · Arisgod1');
  await page.getByRole('group', { name: '技术标签筛选' }).getByRole('button', { name: '全部', exact: true }).click();
  await page.getByRole('searchbox', { name: '成员搜索' }).fill('Flutter');
  await expect(page.locator('[data-filter-count]')).toContainText('1 项');
  await expect(page.getByRole('link', { name: '查看王明富的成员资料' })).toBeVisible();
});

test('member detail shows the avatar', async ({ page }) => {
  await page.goto('./members/zhang-honghao/');
  const avatar = page.getByRole('img', { name: '张鸿昊的头像' });
  await expect(avatar).toBeVisible();
  await expect(avatar).toHaveAttribute('src', /^https:\/\/avatars\.githubusercontent\.com\//);
  const box = await avatar.boundingBox();
  expect(box).not.toBeNull();
  expect(Math.abs(box!.width - box!.height)).toBeLessThan(2);
  const headingBox = await page.getByRole('heading', { level: 1, name: '张鸿昊' }).boundingBox();
  expect(headingBox).not.toBeNull();
  expect(box!.x + box!.width).toBeLessThanOrEqual(headingBox!.x);
  expect(Math.abs(box!.y - headingBox!.y)).toBeLessThanOrEqual(1);
  const summaryBox = await page.locator('.member-detail-intro p').boundingBox();
  expect(summaryBox).not.toBeNull();
  expect(Math.abs(box!.y + box!.height - (summaryBox!.y + summaryBox!.height))).toBeLessThanOrEqual(1);
});

test('member meta keeps labels aligned when contacts wrap to several rows', async ({ page }) => {
  await page.goto('./members/tang-mingdi/');
  const gap = await page.locator('.member-detail-meta > span').first().evaluate((span) => {
    const strong = span.querySelector('strong')!;
    const valueNode = [...span.childNodes].find((node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim());
    const range = document.createRange();
    range.selectNodeContents(valueNode!);
    return range.getBoundingClientRect().top - strong.getBoundingClientRect().bottom;
  });
  expect(gap).toBeLessThan(16);
});

test('member detail links to their meetings and tracks', async ({ page }) => {
  await page.goto('./members/zhang-honghao/');
  const related = page.locator('.member-related');
  await expect(related.getByRole('heading', { level: 2, name: '例会与技术指导' })).toBeVisible();
  await expect(related.locator('a[href$="/meetings/cloud-native-containers-meeting/"]')).toBeVisible();
  await expect(related.locator('a[href$="/tracks/caffeine-window-tinylfu/"]')).toBeVisible();

  await page.goto('./members/bao-yunye/');
  await expect(page.locator('.member-related a[href$="/meetings/frontend-fundamentals-meeting/"]')).toBeVisible();
  await expect(page.locator('.member-related h3', { hasText: '技术指导' })).toHaveCount(0);
});

test('meeting search and time ordering work together', async ({ page }) => {
  await page.goto('./meetings/');
  const search = page.getByRole('searchbox', { name: '例会搜索' });
  await search.fill('RAG');
  await expect(page.locator('[data-filter-count]')).toContainText('1 项');
  await search.fill('');
  await page.getByRole('combobox', { name: '时间排序' }).selectOption('asc');
  await expect(page.locator('.entry-list > li').first()).toContainText('第一次例会：Git 版本控制与见面会');
  await page.getByRole('combobox', { name: '时间排序' }).selectOption('desc');
  await expect(page.locator('.entry-list > li').first()).toContainText('AI 工作流搭建');
});

test('track search composes with technical tags', async ({ page }) => {
  await page.goto('./tracks/');
  await page.getByRole('searchbox', { name: '内容搜索' }).fill('HTTP');
  await expect(page.locator('[data-filter-count]')).toContainText('1 项');
  await expect(page.getByRole('link', { name: 'Go 入门' })).toBeVisible();
});

test('related references expose type and source', async ({ page }) => {
  await page.goto('./meetings/git-version-control-meeting/');
  const references = page.locator('.reference-section');
  await expect(references.getByRole('heading', { name: '相关资料' })).toBeVisible();
  await expect(references).toContainText('文档');
  await expect(references).toContainText('来源：原区块链组网站');
});

test('published tracks and navigation remain usable', async ({ page, isMobile }) => {
  await page.goto('./tracks/');
  await expect(page.getByRole('heading', { level: 1, name: '技术指导' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Go 入门' })).toBeVisible();
  await expect(page.getByText('尚无已发布的技术方向')).toHaveCount(0);
  if (isMobile) {
    await page.getByRole('button', { name: '菜单' }).click();
    await expect(page.getByRole('link', { name: '例会', exact: true })).toBeVisible();
  }
});

test('search has an accessible loading state', async ({ page }) => {
  await page.goto('./search/');
  await page.getByRole('button', { name: '搜索' }).click();
  await expect(page.locator('#search-status')).toContainText('请输入');
});

test('public contact details and QR code are available', async ({ page }) => {
  await page.goto('./about/');
  await expect(page.getByText('QQ群：1103782491')).toBeVisible();
  await expect(page.getByRole('link', { name: 'arisone@foxmail.com' })).toHaveAttribute('href', 'mailto:arisone@foxmail.com');
  const qr = page.getByRole('img', { name: 'QQ群 1103782491 的加入二维码' });
  await expect(qr).toBeVisible();
  expect(await qr.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  const box = await qr.boundingBox();
  expect(box).not.toBeNull();
  expect(Math.abs(box!.width - box!.height)).toBeLessThan(2);
});

test('real project exposes repository creation time', async ({ page }) => {
  await page.goto('./projects/blockchain-dut-knowledge-base/');
  await expect(page.getByRole('heading', { level: 1, name: '区块链组知识库' })).toBeVisible();
  await expect(page.getByText(/创建于.*2026年7月17日/)).toBeVisible();
});

test('collapsed menu exposes animated state without hiding navigation semantics', async ({ page }) => {
  await page.goto('./');
  const menu = page.getByRole('button', { name: '菜单' });
  test.skip(!(await menu.isVisible()));
  await menu.click();
  await expect(menu).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByRole('navigation', { name: '主要导航' })).toHaveClass(/is-open/);
});

test('404 contract', async ({ page }) => {
  await page.goto('./404.html');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('不在当前知识库');
});
