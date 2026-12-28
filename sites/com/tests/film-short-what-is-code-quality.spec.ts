import { test, expect, type Page } from '@playwright/test';

// short-what-is-code-quality, the film review of 2026-12-28 (issues #1, #3): paint order and spacing read off the rendered scene.
const SLUG = 'short-what-is-code-quality';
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
// The box of an element's text itself (a block's box spans its parent's width).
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

for (const o of ['landscape', 'portrait'] as const) {
  test(`trend: no gridline runs through the "Healthier" pill, and it ends where the gridlines end (${o}) (#1)`, async ({ page }) => {
    await open(page, o);
    await seek(page, 'trend', -0.15);
    const r = await page.evaluate(() => {
      const root = [...document.querySelectorAll('*')].find((e) => e.shadowRoot)!.shadowRoot!;
      const pill = root.querySelector('.trend-va')!;
      const p = pill.getBoundingClientRect();
      const lines = [...root.querySelectorAll('line')].map((l) => l.getBoundingClientRect());
      // Every point where a gridline crosses the pill: the pill must be what is seen there.
      const hidden = lines
        .filter((l) => l.top >= p.top && l.top <= p.bottom)
        .flatMap((l) => [0.2, 0.4, 0.6, 0.8].map((f) => root.elementFromPoint(p.left + p.width * f, l.top + l.height / 2)))
        .filter((e) => e !== pill && !pill.contains(e)).length;
      return { hidden, pillRight: p.right, gridRight: Math.max(...lines.map((l) => l.right)) };
    });
    expect(r.hidden).toBe(0);
    expect(r.pillRight).toBeLessThanOrEqual(r.gridRight + 2);
  });

  test(`definition: the step cards give their titles room and hold them centred (${o}) (#3)`, async ({ page }) => {
    await open(page, o);
    await seek(page, 'definition', -0.15);
    const cards = await boxes(page, '.definition-card');
    const titles = await inks(page, '.definition-card b');
    const notes = await inks(page, '.definition-card span');
    cards.forEach((c, i) => {
      // Room each side of the title: at least a tenth of the card (about 30 px), as the other cards have.
      expect(titles[i].x - c.x, `card ${i} left room`).toBeGreaterThanOrEqual(c.w * 0.095);
      expect(c.x + c.w - (titles[i].x + titles[i].w), `card ${i} right room`).toBeGreaterThanOrEqual(c.w * 0.095);
      // The words sit in the middle of the card, not at its top with an empty bottom.
      const top = titles[i].y - c.y, bottom = c.y + c.h - (notes[i].y + notes[i].h);
      expect(Math.abs(top - bottom), `card ${i} vertical balance`).toBeLessThan(12);
    });
  });
}
