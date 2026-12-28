import { test, expect, type Page } from '@playwright/test';

// what-is-code-quality, the film review of 2026-12-28 (issues #1, #2, #3): order and alignment read off the rendered scene.
const SLUG = 'what-is-code-quality';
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
// How visible an element is: its opacity times every ancestor's, up to the shadow root.
const seen = (page: Page, sel: string) =>
  page.evaluate((sel) => {
    const root = [...document.querySelectorAll("*")].find((e) => e.shadowRoot)!.shadowRoot!;
    return [...root.querySelectorAll(sel)].map((el) => {
      let o = 1;
      for (let n: Element | null = el; n; n = n.parentElement) o *= Number(getComputedStyle(n).opacity);
      return o;
    });
  }, sel);

// The grey track the coverage bar fills: the rect under .signals-cov.
const COV_TRACK = 'rect[x="944"][y="700"]:not(.signals-cov)';

test('signals: the coverage track waits for its card (#1)', async ({ page }) => {
  await open(page, 'landscape');
  await seek(page, 'signals', 0.7);
  // Nothing of the four pictures shows before the first card fades in at 1.0 s; the grey coverage track did.
  expect((await seen(page, COV_TRACK))).toEqual([0]);
  await seek(page, 'signals', -0.15);
  expect((await seen(page, COV_TRACK))[0]).toBeGreaterThan(0.99);
});

test('trend: the green "8% and falling" line is drawn before the red "4% and climbing" one, as the voice says them (#2)', async ({ page }) => {
  await open(page, 'landscape');
  const drawn = (sel: string) =>
    page.evaluate((sel) => {
      const root = [...document.querySelectorAll('*')].find((e) => e.shadowRoot)!.shadowRoot!;
      return 1 - Number(getComputedStyle(root.querySelector(sel)!).strokeDashoffset.replace('px', ''));
    }, sel);
  await seek(page, 'trend', 3.1);
  expect(await drawn('.trend-a')).toBeGreaterThan(0.9);
  expect(await drawn('.trend-b')).toBeLessThan(0.05);
});

for (const o of ['landscape', 'portrait'] as const)
  test(`definition: the step pills share the grid's centre with the "Nothing else broke" pill (${o}) (#3)`, async ({ page }) => {
    await open(page, o);
    await seek(page, 'definition', -0.15);
    const faces = await boxes(page, '.definition-face');
    const grid = (Math.min(...faces.map((f) => f.x)) + Math.max(...faces.map((f) => f.x + f.w))) / 2;
    expect(Math.abs(cx(await box(page, '.definition-steps')) - grid)).toBeLessThan(4);
    expect(Math.abs(cx(await box(page, '.definition-ok')) - grid)).toBeLessThan(4);
  });
