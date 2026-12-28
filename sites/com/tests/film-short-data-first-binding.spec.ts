import { test, expect, type Page } from '@playwright/test';

// Film review 2026-12-28 (src/lib/film-review.json): the geometry defects of short-data-first-binding, measured on the rendered show.
// Rects are on screen; wires and cards share the camera, so their relations hold at any push.
const SLUG = 'short-data-first-binding';
type ShowApi = { meta: { scenes: { id: string; start: number; dur: number }[] }; ready: Promise<unknown>; seek: (t: number) => Promise<void> };
type Box = { l: number; t: number; r: number; b: number; cx: number; cy: number };

async function sceneEnd(page: Page, o: 'landscape' | 'portrait', scene: string) {
  if (!page.url().endsWith(`/show/${SLUG}?capture=1&o=${o}`)) {
    await page.setViewportSize(o === 'landscape' ? { width: 1920, height: 1080 } : { width: 1080, height: 1920 });
    await page.goto(`/show/${SLUG}?capture=1&o=${o}`);
  }
  await page.waitForFunction(() => (window as unknown as { __show?: { ready: unknown } }).__show?.ready);
  await page.evaluate(() => (window as unknown as { __show: ShowApi }).__show.ready);
  const s = (await page.evaluate(() => (window as unknown as { __show: ShowApi }).__show.meta)).scenes.find((x) => x.id === scene)!;
  await page.evaluate((t) => (window as unknown as { __show: ShowApi }).__show.seek(t), s.start + s.dur - 0.15);
}

/** Every element matching sel (or, with text, the box of its text), plus the stage. */
const boxes = (page: Page, sel: string, text = false) =>
  page.evaluate(([sel, text]) => {
    const root = [...document.querySelectorAll('*')].find((e) => e.shadowRoot)!.shadowRoot!;
    const box = (q: DOMRect) => ({ l: q.left, t: q.top, r: q.right, b: q.bottom, cx: (q.left + q.right) / 2, cy: (q.top + q.bottom) / 2 });
    return [...root.querySelectorAll(sel as string)].map((e) => {
      if (!text) return box(e.getBoundingClientRect());
      const r = document.createRange(); r.selectNodeContents(e); return box(r.getBoundingClientRect());
    });
  }, [sel, text] as const) as Promise<Box[]>;
const stage = (page: Page) => page.evaluate(() => {
  const q = [...document.querySelectorAll('*')].find((e) => e.shadowRoot)!.getBoundingClientRect();
  return { l: q.left, t: q.top, r: q.right, b: q.bottom, cx: (q.left + q.right) / 2, cy: (q.top + q.bottom) / 2 };
}) as Promise<Box>;
/** A wire's two ends on screen. */
const ends = (page: Page, sel: string) =>
  page.evaluate((sel) => {
    const root = [...document.querySelectorAll('*')].find((e) => e.shadowRoot)!.shadowRoot!;
    const p = root.querySelector(sel) as SVGPathElement;
    const m = p.getScreenCTM()!;
    const at = (d: number) => { const q = p.getPointAtLength(d); const s = new DOMPoint(q.x, q.y).matrixTransform(m); return { x: s.x, y: s.y }; };
    return { a: at(0), b: at(p.getTotalLength()) };
  }, sel);

for (const o of ['landscape', 'portrait'] as const)
  test(`${o} original: the jade wire runs level from the Grace row to the selected card`, async ({ page }) => {
    await sceneEnd(page, o, 'original');
    const { a, b } = await ends(page, '.original-w1');
    const grace = (await boxes(page, '.original-row'))[1];
    const [card] = await boxes(page, '.original-back');
    expect(Math.abs(a.x - grace.r), `start ${a.x} vs row edge ${grace.r}`).toBeLessThanOrEqual(4);
    expect(Math.abs(a.y - grace.cy), `start ${a.y} vs row centre ${grace.cy}`).toBeLessThanOrEqual(3);
    expect(Math.abs(b.y - a.y)).toBeLessThanOrEqual(2);
    expect(Math.abs(b.x - card.l)).toBeLessThanOrEqual(4);
  });
