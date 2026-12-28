import { test, expect, type Page } from '@playwright/test';

// short-one-interface-many-models, the film review of 2026-12-28 (issues #1, #2) read off the rendered scene.
const SLUG = 'short-one-interface-many-models';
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

const inks = (page: Page, sel: string) =>
  page.evaluate((sel) => {
    const root = [...document.querySelectorAll('*')].find((e) => e.shadowRoot)!.shadowRoot!;
    return [...root.querySelectorAll(sel)].map((e) => {
      const range = document.createRange();
      range.selectNodeContents(e);
      const r = range.getBoundingClientRect();
      return { x: r.left, y: r.top, w: r.width, h: r.height };
    });
  }, sel) as Promise<Box[]>;

for (const o of ['landscape', 'portrait'] as const) {
  test(`socket: the trait Chat subtitle has room inside its box (${o}) (#1)`, async ({ page }) => {
    await open(page, o);
    await seek(page, 'socket', -0.15);
    const b = await box(page, '.socket-box');
    const sub = (await inks(page, '.socket-box span'))[0];
    const room = Math.min(sub.x - b.x, b.x + b.w - (sub.x + sub.w));
    expect(room).toBeGreaterThanOrEqual(b.w * 0.05);
  });

  test(`in-process: the tags sit centred on the wires they label (${o}) (#2)`, async ({ page }) => {
    await open(page, o);
    await seek(page, 'in-process', -0.15);
    const w3 = await wireEnds(page, '.in-process-w3');
    expect(Math.abs(cx(await box(page, '.in-process-tag2')) - (w3.a.x + w3.b.x) / 2)).toBeLessThan(4);
    const w1 = await wireEnds(page, '.in-process-w1'), w2 = await wireEnds(page, '.in-process-w2');
    // 'another hop' stands under the gateway service, between its two wires.
    expect(Math.abs(cx(await box(page, '.in-process-tag1')) - (w1.a.x + w2.b.x) / 2)).toBeLessThan(4);
  });
}
