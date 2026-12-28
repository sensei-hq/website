import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { test, expect } from '@playwright/test';

// /admin/films: the film consistency review, each issue opening its scene in the show (Access is bypassed in dev).
// The posting desk (/admin) reads the local D1 that wrangler --local writes; a fresh checkout (CI) has no tables yet.
const APP = fileURLToPath(new URL('..', import.meta.url));

test.describe('Film review', () => {
  test.beforeAll(() => {
    execFileSync('bunx', ['wrangler', 'd1', 'migrations', 'apply', 'DB', '--local'], { cwd: APP, stdio: 'pipe' });
  });

  test('the posting desk links the film review', async ({ page }) => {
    await page.goto('/admin');
    await page.getByRole('link', { name: /Film review/ }).click();
    await expect(page).toHaveURL(/\/admin\/films$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Film review' })).toBeVisible();
  });

  test('lists each film with its issues, each opening its scene in the show', async ({ page }) => {
    await page.goto('/admin/films?status=all');
    const relay = page.locator('section.film[data-film="sensei-relay"]');
    await expect(relay.getByRole('heading', { name: 'sensei-relay' })).toBeVisible();
    const first = relay.locator('li.issue').first();
    await expect(first.locator('.sev')).toHaveText(/high|medium|low/);
    await expect(first.getByRole('link', { name: /Open in show/ })).toHaveAttribute('href', /^\/show\/sensei-relay\?o=(landscape|portrait)&slide=\d+$/);
  });

  test('previews an issue in place, at its scene', async ({ page }) => {
    await page.goto('/admin/films?status=all');
    await page.waitForLoadState('networkidle'); // hydrated: a click before Svelte binds is lost
    const first = page.locator('section.film[data-film="sensei-relay"] li.issue').first();
    await first.getByRole('button', { name: 'Preview' }).click();
    await expect(first.locator('iframe')).toHaveAttribute('src', /^\/show\/sensei-relay\?o=(landscape|portrait)&slide=\d+$/);
  });

  test('filters by severity and status', async ({ page }) => {
    await page.goto('/admin/films?status=all');
    await page.waitForLoadState('networkidle'); // hydrated: a click before Svelte binds is lost
    const all = await page.locator('li.issue').count();
    await page.getByRole('radio', { name: 'High' }).check();
    const high = await page.locator('li.issue').count();
    expect(high).toBeGreaterThan(0);
    expect(high).toBeLessThan(all);
    await expect(page.locator('li.issue .sev').filter({ hasNotText: 'high' })).toHaveCount(0);
  });

  test('lists the films still waiting for their design', async ({ page }) => {
    await page.goto('/admin/films');
    const pending = page.locator('section.pending li');
    await expect(pending).toHaveCount(14);
    await expect(pending.filter({ hasText: 'short-prompt-injection-one-email' })).toContainText('live');
  });
});
