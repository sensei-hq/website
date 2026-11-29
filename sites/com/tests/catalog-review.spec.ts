import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { test, expect } from '@playwright/test';

// /admin/catalog/<slug>: one staged video, full screen as YouTube shows it, with the Publish button.
// The dev server (Access bypassed in dev) reads the local D1 that wrangler --local writes, so these seed it.
const APP = fileURLToPath(new URL('..', import.meta.url));
const d1 = (...args: string[]) => execFileSync('bunx', ['wrangler', 'd1', ...args, '--local'], { cwd: APP, stdio: 'pipe' });
const sql = (command: string) => d1('execute', 'DB', '--command', command);

const FILM = {
  title: 'Many assistants, one goal', short: false, tags: ['sensei'],
  description: 'Sensei Relay\n\n0:00 In silos\n\nhttps://sensei-hq.com/articles/sensei-relay #sensei',
  media: [
    { key: 'sensei-relay/sensei-relay-vo.mp4', sha256: 'a', type: 'video/mp4' },
    { key: 'sensei-relay/youtube-sensei-relay-thumb.jpg', sha256: 'c', type: 'image/jpeg' },
  ],
};
const SHORT = { title: 'One schema, every engine', short: true, tags: [], description: 'https://sensei-hq.org/articles/schema-as-code', media: [{ key: 'schema-as-code/schema-as-code-vo.mp4', sha256: 'a', type: 'video/mp4' }] };
const stage = (slug: string, post: object) =>
  sql(`INSERT OR REPLACE INTO staged (slug, channel, post, content_sha, staged_by, staged_at) VALUES ('${slug}', 'youtube', '${JSON.stringify(post).replace(/'/g, "''")}', 'e2e', 'e2e', '2026-11-29T00:00:00Z')`);

test.describe('Catalog review screen', () => {
  test.describe.configure({ mode: 'serial' });
  test.beforeAll(() => {
    d1('migrations', 'apply', 'DB');
    stage('sensei-relay', FILM);
    stage('schema-as-code', SHORT);
  });
  test.afterAll(() => sql("DELETE FROM staged WHERE content_sha = 'e2e'"));

  test('the catalog links a staged video to its review screen', async ({ page }) => {
    await page.goto('/admin/catalog');
    await page.getByRole('link', { name: 'Review and publish' }).and(page.locator('[href="/admin/catalog/sensei-relay"]')).click();
    await expect(page).toHaveURL(/\/admin\/catalog\/sensei-relay$/);
  });

  test('a film shows as a YouTube watch page', async ({ page }) => {
    await page.goto('/admin/catalog/sensei-relay');
    await expect(page.locator('.watch video')).toHaveAttribute('src', '/api/admin/media/sensei-relay/sensei-relay-vo.mp4');
    await expect(page.locator('.watch video')).toHaveAttribute('poster', '/api/admin/media/sensei-relay/youtube-sensei-relay-thumb.jpg');
    await expect(page.getByRole('heading', { level: 1, name: 'Many assistants, one goal' })).toBeVisible();
    await expect(page.locator('.desc a[href="https://sensei-hq.com/articles/sensei-relay"]')).toBeVisible();
    await expect(page.locator('.desc .tag', { hasText: '#sensei' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Publish to YouTube' })).toBeVisible();
    await expect(page.getByRole('link', { name: /Catalog/ })).toHaveAttribute('href', '/admin/catalog');
  });

  test('the whole description shows, nothing clipped, and the page scrolls to it', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto('/admin/catalog/sensei-relay');
    const box = page.locator('.watch .box');
    expect(await box.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
    await page.mouse.wheel(0, 2000);
    await expect(page.locator('.desc a[href="https://sensei-hq.com/articles/sensei-relay"]')).toBeInViewport();
  });

  test('the player and the text below it share one centred column', async ({ page }) => {
    await page.setViewportSize({ width: 1600, height: 800 });
    await page.goto('/admin/catalog/sensei-relay');
    const player = (await page.locator('.watch .player').boundingBox())!;
    const below = (await page.locator('.watch .below').boundingBox())!;
    expect(Math.abs(player.x - below.x)).toBeLessThanOrEqual(1);
    expect(Math.abs(player.width - below.width)).toBeLessThanOrEqual(1);
    expect(Math.abs(player.x + player.width / 2 - 800)).toBeLessThanOrEqual(10);
  });

  test('a Short shows upright, as the Shorts player does', async ({ page }) => {
    await page.goto('/admin/catalog/schema-as-code');
    await expect(page.locator('.short video')).toHaveAttribute('src', '/api/admin/media/schema-as-code/schema-as-code-vo.mp4');
    const box = await page.locator('.short video').boundingBox();
    expect(box!.height).toBeGreaterThan(box!.width);
    await expect(page.getByRole('button', { name: 'Publish to YouTube' })).toBeVisible();
  });

  test('an article with nothing staged is not found', async ({ request }) => {
    expect((await request.get('/admin/catalog/protected-by-default')).status()).toBe(404);
    expect((await request.get('/admin/catalog/no-such-article')).status()).toBe(404);
  });
});
