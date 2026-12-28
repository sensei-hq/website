import { test, expect, type Page } from '@playwright/test';

// one-thing-today, the film review of 2026-12-28 (issues one-thing-today#1, #2, #4): geometry read off the
// rendered scene, in the stage's own pixels.
type Orientation = 'landscape' | 'portrait';
type ShowApi = { meta: { scenes: { id: string; start: number; dur: number }[] }; ready: Promise<unknown>; seek: (t: number) => Promise<void> };
type Box = { x: number; y: number; w: number; h: number };

async function open(page: Page, o: Orientation) {
  await page.setViewportSize(o === 'landscape' ? { width: 1920, height: 1080 } : { width: 1080, height: 1920 });
  await page.goto(`/show/one-thing-today?capture=1&o=${o}`);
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
const meets = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

for (const o of ['landscape', 'portrait'] as const) {
  test(`insights: the Apply chip sits inside the top Now card, clear of its words and the next card (${o})`, async ({ page }) => {
    await open(page, o);
    await seek(page, 'insights', 6.0);
    const r = await page.evaluate(() => {
      const root = [...document.querySelectorAll('*')].find((e) => e.shadowRoot)!.shadowRoot!;
      const b = (el: Element) => { const q = el.getBoundingClientRect(); return { x: q.left, y: q.top, w: q.width, h: q.height }; };
      const [k0, k1] = [...root.querySelectorAll('.insights-k')];
      const words: { x: number; y: number; w: number; h: number }[] = [];
      for (const n of k0.childNodes) if (n.nodeType === 3) { const g = document.createRange(); g.selectNodeContents(n); words.push(...[...g.getClientRects()].map((q) => ({ x: q.left, y: q.top, w: q.width, h: q.height }))); }
      return { btn: b(root.querySelector('.insights-btn')!), k0: b(k0), k1: b(k1), words, shown: Number(getComputedStyle(root.querySelector('.insights-btn')!).opacity) };
    });
    expect(r.shown).toBeGreaterThan(0.9);
    expect(r.btn.x).toBeGreaterThanOrEqual(r.k0.x);
    expect(r.btn.y).toBeGreaterThanOrEqual(r.k0.y);
    expect(r.btn.x + r.btn.w).toBeLessThanOrEqual(r.k0.x + r.k0.w);
    expect(r.btn.y + r.btn.h).toBeLessThanOrEqual(r.k0.y + r.k0.h);
    expect(meets(r.btn, r.k1)).toBe(false);
    expect(meets(r.k0, r.k1)).toBe(false);
    expect(r.words.filter((w) => meets(w, r.btn))).toEqual([]);
  });
}

test('loop: an arrowhead shows only once its arc has drawn to it, and an undrawn arc shows nothing', async ({ page }) => {
  await open(page, 'landscape');
  const early: string[] = [];
  for (let t = 0; t <= 9; t += 0.2) {
    await seek(page, 'loop', t);
    const arcs = await page.evaluate(() => {
      const root = [...document.querySelectorAll('*')].find((e) => e.shadowRoot)!.shadowRoot!;
      return [...root.querySelectorAll<SVGPathElement>('.loop-a')].map((p) => ({
        head: /url\(/.test(p.getAttribute('marker-end') ?? '') && Number(getComputedStyle(p).opacity) > 0.05,
        drawn: 1 - Number(p.style.strokeDashoffset || 0),
        shown: Number(getComputedStyle(p).opacity) > 0.05,
      }));
    });
    arcs.forEach((a, i) => { if (a.head && a.drawn < 0.98) early.push(`arc ${i} at ${t.toFixed(1)} s, drawn ${a.drawn.toFixed(2)}`); });
    // Nor its round cap, as a dot, before it starts to draw.
    arcs.forEach((a, i) => { if (a.shown && a.drawn <= 0.001) early.push(`arc ${i} at ${t.toFixed(1)} s shows a dot`); });
  }
  expect(early).toEqual([]);
});

test('today: the session tiles line up with the rows above and keep the window padding (landscape)', async ({ page }) => {
  await open(page, 'landscape');
  await seek(page, 'today', -0.15);
  const ses = await boxes(page, '.today-ses span');
  const sup = await boxes(page, '.today-sup');
  const [win] = await boxes(page, '.today-win');
  const right = (bs: Box[]) => Math.max(...bs.map((b) => b.x + b.w));
  const left = (bs: Box[]) => Math.min(...bs.map((b) => b.x));
  expect(Math.abs(right(ses) - right(sup))).toBeLessThanOrEqual(2);
  expect(Math.abs(left(ses) - left(sup))).toBeLessThanOrEqual(2);
  const bottom = Math.max(...ses.map((b) => b.y + b.h));
  // The window's side padding is 30 px (scaled by the camera push): the bottom keeps at least as much.
  expect(win.y + win.h - bottom).toBeGreaterThanOrEqual(left(sup) - win.x - 2);
});
