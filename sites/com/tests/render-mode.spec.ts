import { test, expect, type Page } from '@playwright/test';

// Owner, 2026-11-28: postable videos render dark ("dark feels better for yt"). emaki render captures /show/<film>?capture=1,
// which draws light by default (so a render never depends on the machine); ?mode=dark|light picks the look.
const FILM = 'sensei-relay';

async function stageMode(page: Page, query: string) {
  await page.goto(`/show/${FILM}?capture=1${query}`);
  await page.waitForFunction(() => (window as unknown as { __show?: { ready: unknown } }).__show?.ready);
  await page.evaluate(() => (window as unknown as { __show: { ready: Promise<unknown> } }).__show.ready);
  return page.evaluate(() => {
    const find = (root: Document | ShadowRoot): HTMLElement | null => {
      const hit = root.querySelector<HTMLElement>('#stage');
      if (hit) return hit;
      for (const el of root.querySelectorAll('*')) if (el.shadowRoot) { const s = find(el.shadowRoot); if (s) return s; }
      return null;
    };
    return find(document)?.dataset.mode ?? null;
  });
}

test.describe('render look', () => {
  test.use({ colorScheme: 'dark' });

  test('a capture is light by default, even on a dark machine', async ({ page }) => {
    expect(await stageMode(page, '')).toBe('light');
  });

  test('?mode=dark captures the film dark', async ({ page }) => {
    expect(await stageMode(page, '&mode=dark')).toBe('dark');
  });

  test('?mode=light captures it light', async ({ page }) => {
    expect(await stageMode(page, '&mode=light')).toBe('light');
  });
});

// Owner, 2026-11-29: the end card's border was the light-mode hairline (#DCD7CD) on the dark render, a bright outline.
test('the end card border stays a soft hairline in dark mode', async ({ page }) => {
  await page.goto(`/show/${FILM}?capture=1&mode=dark`);
  await page.waitForFunction(() => (window as unknown as { __show?: { ready: unknown } }).__show?.ready);
  const lum = await page.evaluate(async () => {
    const s = (window as unknown as { __show: { ready: Promise<unknown>; meta: { duration: number }; seek: (t: number) => Promise<void> } }).__show;
    await s.ready;
    await s.seek(s.meta.duration - 0.5);
    const find = (root: Document | ShadowRoot): HTMLElement | null => {
      const hit = root.querySelector<HTMLElement>('.handover-end');
      if (hit) return hit;
      for (const el of root.querySelectorAll('*')) if (el.shadowRoot) { const f = find(el.shadowRoot); if (f) return f; }
      return null;
    };
    const card = find(document)!;
    const [r, g, b] = getComputedStyle(card).borderTopColor.match(/[\d.]+/g)!.map(Number);
    return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  });
  expect(lum).toBeLessThan(0.3);
});
