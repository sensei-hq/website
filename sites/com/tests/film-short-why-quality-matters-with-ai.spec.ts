import { test, expect, type Page } from '@playwright/test';

// short-why-quality-matters-with-ai, the film review of 2026-12-28 (issues #1–#4): wires and centres read off the rendered scene.
const SLUG = 'short-why-quality-matters-with-ai';
type Orientation = 'landscape' | 'portrait';
type ShowApi = { meta: { scenes: { id: string; start: number; dur: number }[] }; ready: Promise<unknown>; seek: (t: number) => Promise<void> };
type Box = { x: number; y: number; w: number; h: number };

async function open(page: Page, o: Orientation) {
  await page.setViewportSize(o === 'landscape' ? { width: 1920, height: 1080 } : { width: 1080, height: 1920 });
  await page.goto(`/show/${SLUG}?capture=1&o=${o}`, { waitUntil: "networkidle" }); // the webfonts set the text widths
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
const boxes = (page: Page, sel: string) =>
  page.evaluate((sel) => {
    const root = [...document.querySelectorAll('*')].find((e) => e.shadowRoot)!.shadowRoot!;
    return [...root.querySelectorAll(sel)].map((e) => {
      const r = e.getBoundingClientRect();
      return { x: r.left, y: r.top, w: r.width, h: r.height };
    });
  }, sel) as Promise<Box[]>;
const box = async (page: Page, sel: string) => (await boxes(page, sel))[0];
const cx = (b: Box) => b.x + b.w / 2;
// Screen points where a wire (an SVG path) starts and ends.
const wireEnds = (page: Page, sel: string) =>
  page.evaluate((sel) => {
    const root = [...document.querySelectorAll("*")].find((e) => e.shadowRoot)!.shadowRoot!;
    const p = root.querySelector(sel) as SVGPathElement;
    const m = p.getScreenCTM()!;
    const at = (l: number) => {
      const q = p.getPointAtLength(l);
      const s = new DOMPoint(q.x, q.y).matrixTransform(m);
      return { x: s.x, y: s.y };
    };
    return { a: at(0), b: at(p.getTotalLength()) };
  }, sel);

for (const o of ['landscape', 'portrait'] as const) {
  test(`review-bottleneck: the gate, the wires through it and the card below share one centre (${o}) (#1)`, async ({ page }) => {
    await open(page, o);
    await seek(page, 'review-bottleneck', -0.15);
    const gate = await box(page, '.bottle-gate');
    const mid = cx(gate);
    expect(Math.abs(cx(await box(page, '.bottle-out')) - mid)).toBeLessThan(3);
    expect(Math.abs(cx((await boxes(page, '.bottle-pr'))[1]) - mid)).toBeLessThan(3);
    const [w1, w2, w3, w4] = await Promise.all(['.bottle-w1', '.bottle-w2', '.bottle-w3', '.bottle-w4'].map((w) => wireEnds(page, w)));
    expect(Math.abs(w2.b.x - mid)).toBeLessThan(3);
    expect(Math.abs((w1.b.x + w3.b.x) / 2 - mid)).toBeLessThan(3);
    expect(Math.abs(w4.a.x - mid)).toBeLessThan(3);
    expect(Math.abs(w4.b.x - mid)).toBeLessThan(3);
  });

  // #2–#4: each wire leaves the bottom edge of the card it comes from, not from inside it under its words.
  const from: [string, string, string][] = [
    ['hook', '.hook-src', '.hook-w1'], ['hook', '.hook-src', '.hook-w2'], ['hook', '.hook-src', '.hook-w3'],
    ['codebase-prompt', '.prompt-in-hot', '.prompt-w1'], ['codebase-prompt', '.prompt-in-ok', '.prompt-w2'],
    ['review-bottleneck', '.bottle-pr:nth-of-type(1)', '.bottle-w1'], ['review-bottleneck', '.bottle-pr:nth-of-type(2)', '.bottle-w2'],
    ['review-bottleneck', '.bottle-pr:nth-of-type(3)', '.bottle-w3'], ['review-bottleneck', '.bottle-gate', '.bottle-w4'],
  ];
  for (const [scene, card, wire] of from)
    test(`${scene}: ${wire} starts at the bottom of ${card} (${o})`, async ({ page }) => {
      await open(page, o);
      await seek(page, scene, -0.15);
      const c = await box(page, card);
      const { a } = await wireEnds(page, wire);
      expect(a.y).toBeGreaterThanOrEqual(c.y + c.h - 2);
      expect(a.y).toBeLessThanOrEqual(c.y + c.h + 14);
    });
}
