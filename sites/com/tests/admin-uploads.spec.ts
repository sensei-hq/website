import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { test, expect } from '@playwright/test';

// /admin/uploads: scheduled YouTube uploads, one every few hours from the approved backlog (Access is bypassed in dev).
// The dev server reads the local D1 that wrangler --local writes, so these seed it.
const APP = fileURLToPath(new URL('..', import.meta.url));
const d1 = (...args: string[]) => execFileSync('bunx', ['wrangler', 'd1', ...args, '--local'], { cwd: APP, stdio: 'pipe' });
const sql = (command: string) => d1('execute', 'DB', '--command', command);
const POST = JSON.stringify({ title: 'Schema as code', short: true, media: [{ key: 'schema-as-code/v.mp4', sha256: 'a', type: 'video/mp4' }] });

test.describe('Scheduled uploads', () => {
  test.describe.configure({ mode: 'serial' });
  test.beforeAll(() => {
    d1('migrations', 'apply', 'DB');
    sql("DELETE FROM approvals WHERE content_sha = 'e2e-up'");
    sql(`INSERT OR REPLACE INTO staged (slug, channel, post, content_sha, staged_by, staged_at) VALUES ('schema-as-code', 'youtube', '${POST}', 'e2e-up', 'e2e', '2026-11-29T00:00:00Z')`);
    sql("INSERT OR REPLACE INTO settings (key, value) VALUES ('upload_gap_min_hours', '4'), ('upload_gap_max_hours', '6')");
    // The schedule is empty while posting is paused (the desk starts paused).
    sql("INSERT OR REPLACE INTO settings (key, value) VALUES ('paused', '0')");
  });
  test.afterAll(() => {
    sql("DELETE FROM approvals WHERE content_sha = 'e2e-up'");
    sql("DELETE FROM staged WHERE content_sha = 'e2e-up'");
    sql("INSERT OR REPLACE INTO settings (key, value) VALUES ('paused', '1')");
  });

  test('the posting desk links the upload schedule', async ({ page }) => {
    await page.goto('/admin');
    await page.getByRole('link', { name: /Scheduled uploads/ }).click();
    await expect(page).toHaveURL(/\/admin\/uploads$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Scheduled uploads' })).toBeVisible();
  });

  test('shows the gap between uploads and saves a new one', async ({ page }) => {
    await page.goto('/admin/uploads');
    await page.waitForLoadState('networkidle');
    await expect(page.getByLabel('At least (hours)')).toHaveValue('4');
    await expect(page.getByLabel('At most (hours)')).toHaveValue('6');
    await page.getByLabel('At least (hours)').fill('5');
    await page.getByRole('button', { name: 'Save the gap' }).click();
    await expect(page.locator('.okmsg')).toContainText('5–6 hours');
    await page.reload();
    await expect(page.getByLabel('At least (hours)')).toHaveValue('5');
  });

  test('a staged video awaiting approval is listed; approving the backlog puts it on the schedule', async ({ page }) => {
    await page.goto('/admin/uploads');
    await page.waitForLoadState('networkidle');
    const row = (section: string) => page.locator(`section.${section} li`).filter({ has: page.locator('a[href="/admin/catalog/schema-as-code"]') });
    await expect(row('awaiting')).toBeVisible();
    await page.getByRole('button', { name: /Approve all \d+ for YouTube/ }).click();
    await expect(page.locator('.okmsg')).toContainText('Approved');
    await expect(row('plan')).toBeVisible();
    await expect(row('awaiting')).toHaveCount(0);
  });
});
