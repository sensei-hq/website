import { test, expect, type Page } from '@playwright/test';

// short-measure-right-work, the film review of 2026-12-28 (issue short-measure-right-work#1): geometry read off the
// rendered scene, in the stage's own pixels.
type Orientation = 'landscape' | 'portrait';
type ShowApi = { meta: { scenes: { id: string; start: number; dur: number }[] }; ready: Promise<unknown>; seek: (t: number) => Promise<void> };
type Box = { x: number; y: number; w: number; h: number };

async function open(page: Page, o: Orientation) {
  await page.setViewportSize(o === 'landscape' ? { width: 1920, height: 1080 } : { width: 1080, height: 1920 });
  await page.goto(`/show/short-measure-right-work?capture=1&o=${o}`);
  await page.waitForFunction(() => (window as unknown as { __show?: { ready: unknown } }).__show?.ready);
  await page.evaluate(() => (window as unknown as { __show: ShowApi }).__show.ready);
  // The words wrap by their real fonts: measure once Fraunces and Inter are in.
  await page.waitForFunction(() => ['Fraunces', 'Inter'].every((f) => [...document.fonts].some((x) => x.family.replace(/"/g, '') === f && x.status === 'loaded')));
}
// Seek to `at` seconds into the scene; a negative `at` counts back from its end.
async function seek(page: Page, scene: string, at: number) {
  await page.evaluate(
    ([scene, at]) => {
      const show = (window as unknown as { __show: ShowApi }).__show;
      const s = show.meta.scenes.find((x) => x.id === scene)!;
      return show.seek(at < 0 ? s.start + s.dur + at : s.start + at);
    },
    [scene, at] as const,
  );
}
const boxes = (page: Page, sel: string) =>
  page.evaluate((sel) => {
    const root = [...document.querySelectorAll('*')].find((e) => e.shadowRoot)!.shadowRoot!;
    return [...root.querySelectorAll(sel)].map((el) => {
      const r = el.getBoundingClientRect();
      return { x: r.left, y: r.top, w: r.width, h: r.height };
    });
  }, sel) as Promise<Box[]>;

for (const o of ['landscape', 'portrait'] as const)
  test(`grouped: the Illustrative note lines up with the grid's right edge (${o})`, async ({ page }) => {
    await open(page, o);
    await seek(page, 'grouped', -0.15);
    const cols = await boxes(page, '.grouped-col');
    const [note] = await boxes(page, '.grouped-note');
    const right = Math.max(...cols.map((c) => c.x + c.w));
    expect(Math.abs(note.x + note.w - right)).toBeLessThanOrEqual(4);
  });

test('grouped: the bracket shows nothing until it starts to draw', async ({ page }) => {
  await open(page, 'landscape');
  const early: string[] = [];
  for (let t = 0; t < 3.0; t += 0.2) {
    await seek(page, 'grouped', t);
    const r = await page.evaluate(() => {
      const root = [...document.querySelectorAll('*')].find((e) => e.shadowRoot)!.shadowRoot!;
      const p = root.querySelector<SVGPathElement>('.grouped-link')!;
      return { o: Number(getComputedStyle(p).opacity), drawn: 1 - Number(p.style.strokeDashoffset || 1) };
    });
    if (r.o > 0 && r.drawn <= 0.001) early.push(`${t.toFixed(1)} s`);
  }
  expect(early).toEqual([]);
});
