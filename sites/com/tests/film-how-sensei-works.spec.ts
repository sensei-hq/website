import { test, expect, type Page } from '@playwright/test';

// how-sensei-works, the film review of 2026-12-28 (issues how-sensei-works#1, #3, #5, #6): geometry and order checks
// read off the rendered scene, in the stage's own pixels.
type Orientation = 'landscape' | 'portrait';
type ShowApi = { meta: { scenes: { id: string; start: number; dur: number }[] }; ready: Promise<unknown>; seek: (t: number) => Promise<void> };
type Box = { x: number; y: number; w: number; h: number };

async function open(page: Page, o: Orientation) {
  await page.setViewportSize(o === 'landscape' ? { width: 1920, height: 1080 } : { width: 1080, height: 1920 });
  await page.goto(`/show/how-sensei-works?capture=1&o=${o}`);
  await page.waitForFunction(() => (window as unknown as { __show?: { ready: unknown } }).__show?.ready);
  await page.evaluate(() => (window as unknown as { __show: ShowApi }).__show.ready);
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
const box = (page: Page, sel: string) =>
  page.evaluate((sel) => {
    const root = [...document.querySelectorAll('*')].find((e) => e.shadowRoot)!.shadowRoot!;
    const r = root.querySelector(sel)!.getBoundingClientRect();
    return { x: r.left, y: r.top, w: r.width, h: r.height };
  }, sel) as Promise<Box>;

for (const o of ['landscape', 'portrait'] as const) {
  test(`together: the caption sits centred in the ring (${o})`, async ({ page }) => {
    await open(page, o);
    await seek(page, 'together', -0.15);
    const ring = await box(page, '.together-ring');
    const mid = await box(page, '.together-mid');
    expect(Math.abs(mid.x + mid.w / 2 - (ring.x + ring.w / 2))).toBeLessThan(8);
    expect(Math.abs(mid.y + mid.h / 2 - (ring.y + ring.h / 2))).toBeLessThan(8);
  });

  test(`machine: the lock pill stands inside the YOUR MACHINE panel (${o})`, async ({ page }) => {
    await open(page, o);
    await seek(page, 'machine', -0.15);
    const zone = await box(page, '.machine-z');
    const lock = await box(page, '.machine-lock');
    expect(lock.x).toBeGreaterThanOrEqual(zone.x + 10);
    expect(lock.x + lock.w).toBeLessThanOrEqual(zone.x + zone.w - 10);
  });

  test(`dojo: the wires meet the laptops and carry arrowheads (${o})`, async ({ page }) => {
    await open(page, o);
    await seek(page, 'dojo', -0.15);
    const r = await page.evaluate(() => {
      const root = [...document.querySelectorAll('*')].find((e) => e.shadowRoot)!.shadowRoot!;
      const top = Math.min(...[...root.querySelectorAll('.dojo-m rect')].map((x) => Number(x.getAttribute('y')) || 1e9));
      // Where each wire touches a laptop: an up wire's start, a down wire's arrowhead tip (or its end, if it has none).
      const tips = [...root.querySelectorAll<SVGGraphicsElement>('.dojo-ahd')].map((h) => h.getBBox().y + h.getBBox().height);
      const downs = tips.length ? tips : [...root.querySelectorAll<SVGPathElement>('.dojo-dn')].map((p) => p.getPointAtLength(p.getTotalLength()).y);
      const ups = [...root.querySelectorAll<SVGPathElement>('.dojo-up')].map((p) => p.getPointAtLength(0).y);
      const heads = [...root.querySelectorAll<SVGElement>('.dojo-ah')].filter((h) => Number(getComputedStyle(h).opacity) > 0.9).length;
      return { top, ends: [...ups, ...downs], heads };
    });
    // The laptop's 4 px outline starts 2 px above its rect: a wire stops on it, not 10 px short.
    expect(r.ends).toHaveLength(6);
    for (const y of r.ends) expect(Math.abs(y - (r.top - 2))).toBeLessThanOrEqual(2);
    expect(r.heads).toBe(6);
  });
}

test('together: the ring grows out of the first step, not before it', async ({ page }) => {
  await open(page, 'landscape');
  for (let t = 0; t <= 3; t += 0.1) {
    await seek(page, 'together', t);
    const s = await page.evaluate(() => {
      const root = [...document.querySelectorAll('*')].find((e) => e.shadowRoot)!.shadowRoot!;
      const ring = root.querySelector<SVGPathElement>('.together-ring')!;
      const first = root.querySelector<HTMLElement>('.together-n')!;
      return { drawn: 1 - Number(ring.style.strokeDashoffset || 0), first: Number(getComputedStyle(first).opacity) };
    });
    if (s.drawn > 0.005) expect(s.first, `ring ${(s.drawn * 100).toFixed(1)}% drawn at ${t.toFixed(1)} s before 'Sensei learns'`).toBeGreaterThan(0.2);
  }
});
