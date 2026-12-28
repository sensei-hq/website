import { test, expect, type Page } from '@playwright/test';

// Mitigate AI Quality Risks (short), film review 2026-12-28: in "A vague ask" each '?' stayed visible after the red
// guess squiggle was drawn through it. The question must give way to the guess.
type ShowApi = { meta: { scenes: { id: string; start: number; dur: number }[] }; ready: Promise<unknown>; seek: (t: number) => Promise<void> };
const SLUG = 'short-mitigate-ai-quality-risks';

async function open(page: Page) {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto(`/show/${SLUG}?capture=1&o=landscape`, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => (window as unknown as { __show?: { ready: unknown } }).__show?.ready);
  await page.evaluate(() => (window as unknown as { __show: ShowApi }).__show.ready);
  await page.evaluate(() => document.fonts.ready);
}
async function seek(page: Page, f: number) {
  await page.evaluate((f) => {
    const show = (window as unknown as { __show: ShowApi }).__show;
    const s = show.meta.scenes.find((x) => x.id === 'why')!;
    return show.seek(f === 1 ? s.start + s.dur - 0.15 : s.start + s.dur * f);
  }, f);
}
const marks = (page: Page) =>
  page.evaluate(() => {
    const root = [...document.querySelectorAll('*')].find((e) => e.shadowRoot)!.shadowRoot!;
    return [...root.querySelectorAll('.why-gap text')].map((e) => Number(getComputedStyle(e).opacity));
  });

test("why: each '?' is shown before its guess and gone once the guess is drawn", async ({ page }) => {
  await open(page);
  await seek(page, 0.12);
  const before = await marks(page);
  expect(before.length).toBe(4);
  expect(before.every((o) => o > 0.9), `before the guesses: ${before}`).toBe(true);
  for (const f of [0.45, 0.65, 1]) {
    await seek(page, f);
    const after = await marks(page);
    expect(after.every((o) => o < 0.05), `at ${f * 100}%: ${after}`).toBe(true);
  }
});
