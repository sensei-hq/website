import { test, expect, type Page } from '@playwright/test';

// measure-right-work, the film review of 2026-12-28 (issues measure-right-work#1, #2, #3, #4): geometry read off the
// rendered scene, in the stage's own pixels, from both twins of each scene (the .js module and the .json data).
type Orientation = 'landscape' | 'portrait';
type ShowApi = { meta: { scenes: { id: string; start: number; dur: number }[] }; ready: Promise<unknown>; seek: (t: number) => Promise<void> };
type Box = { x: number; y: number; w: number; h: number };

async function open(page: Page, o: Orientation, src: 'js' | 'json') {
  await page.setViewportSize(o === 'landscape' ? { width: 1920, height: 1080 } : { width: 1080, height: 1920 });
  await page.goto(`/show/measure-right-work?capture=1&o=${o}&src=${src}`);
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

for (const src of ['js', 'json'] as const) {
  test(`sensei: the bracket shows nothing until it starts to draw (${src})`, async ({ page }) => {
    await open(page, 'landscape', src);
    const early: string[] = [];
    for (let t = 0; t < 3.8; t += 0.2) {
      await seek(page, 'sensei', t);
      const o = await page.evaluate(() => {
        const root = [...document.querySelectorAll('*')].find((e) => e.shadowRoot)!.shadowRoot!;
        return Number(getComputedStyle(root.querySelector('.sensei-link')!).opacity);
      });
      if (o > 0) early.push(`${t.toFixed(1)} s: opacity ${o}`);
    }
    expect(early).toEqual([]);
  });

  test(`pair: the REWORK label stands clear of the trend card's bottom border (${src})`, async ({ page }) => {
    await open(page, 'landscape', src);
    await seek(page, 'pair', -0.15);
    const r = await page.evaluate(() => {
      const root = [...document.querySelectorAll('*')].find((e) => e.shadowRoot)!.shadowRoot!;
      const lab = (s: string) => [...root.querySelectorAll('.pair-lab')].find((x) => x.textContent === s)!.getBoundingClientRect();
      const warn = root.querySelector('.pair-warn')!.getBoundingClientRect();
      return { below: warn.bottom - lab('REWORK').bottom, above: lab('RESOLUTION').top - warn.top };
    });
    // The two trend labels sit as far from the card's bottom border as from its top one.
    expect(r.below).toBeGreaterThanOrEqual(12);
    expect(Math.abs(r.below - r.above)).toBeLessThanOrEqual(6);
  });

  for (const scene of ['sensei', 'pair'])
    test(`${scene}: the portrait keeps a side margin like the other films (${src})`, async ({ page }) => {
      await open(page, 'portrait', src);
      await seek(page, scene, -0.15);
      const sel = scene === 'sensei' ? '.sensei-col' : '.pair-card, .pair-warn';
      const bs = await boxes(page, sel);
      expect(Math.min(...bs.map((b) => b.x))).toBeGreaterThanOrEqual(44);
      expect(Math.max(...bs.map((b) => b.x + b.w))).toBeLessThanOrEqual(1080 - 44);
    });
}
