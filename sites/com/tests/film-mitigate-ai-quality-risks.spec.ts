import { test, expect, type Page } from '@playwright/test';
import { PNG } from 'pngjs';

// Mitigate AI Quality Risks, film review 2026-12-28: lines that do not meet what they connect.
// - hook: the review saw the green progress line drift off the centre of the grey track. Measured, it strays at most
//   2 px (the browser's stroke of the 34 px track at the tight turn after gate 2); this guards that it stays within 3.
// - sensei: the correction → rule connector was a floating stub touching neither end, with no arrowhead.
// - sensei: the red work line was painted over the plan-step circles, running through their centres.
type ShowApi = { meta: { scenes: { id: string; start: number; dur: number }[] }; ready: Promise<unknown>; seek: (t: number) => Promise<void> };
const SLUG = 'mitigate-ai-quality-risks';

async function open(page: Page, o: 'landscape' | 'portrait') {
  await page.setViewportSize(o === 'landscape' ? { width: 1920, height: 1080 } : { width: 1080, height: 1920 });
  await page.goto(`/show/${SLUG}?capture=1&o=${o}`, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => (window as unknown as { __show?: { ready: unknown } }).__show?.ready);
  await page.evaluate(() => (window as unknown as { __show: ShowApi }).__show.ready);
  await page.evaluate(() => document.fonts.ready);
}
async function seekEnd(page: Page, id: string) {
  await page.evaluate((id) => {
    const show = (window as unknown as { __show: ShowApi }).__show;
    const s = show.meta.scenes.find((x) => x.id === id)!;
    return show.seek(s.start + s.dur - 0.15);
  }, id);
}

test('hook: the progress line runs along the centre of the track', async ({ page }) => {
  await open(page, 'landscape');
  await seekEnd(page, 'hook');
  // Points on the track's centre line (screen space) with the unit normal, away from the gates and the end dot.
  const pts = await page.evaluate(() => {
    const root = [...document.querySelectorAll('*')].find((e) => e.shadowRoot)!.shadowRoot!;
    const road = root.querySelector<SVGPathElement>('.hook-road')!, m = road.getScreenCTM()!, L = road.getTotalLength();
    const keep = [...root.querySelectorAll('.hook-gate, .hook-dot')].map((g) => g.getBoundingClientRect());
    const scr = (p: DOMPoint) => [m.a * p.x + m.c * p.y + m.e, m.b * p.x + m.d * p.y + m.f];
    const out: number[][] = [];
    for (let k = 2; k < 78; k++) {
      const [x, y] = scr(road.getPointAtLength((L * k) / 80)), [x2, y2] = scr(road.getPointAtLength((L * k) / 80 + 1));
      if (keep.some((r) => x > r.left - 30 && x < r.right + 30 && y > r.top - 30 && y < r.bottom + 30)) continue;
      const n = Math.hypot(x2 - x, y2 - y);
      out.push([x, y, -(y2 - y) / n, (x2 - x) / n]);
    }
    return out;
  });
  const png = PNG.sync.read(await page.screenshot());
  const px = (x: number, y: number) => { const i = (Math.round(y) * png.width + Math.round(x)) * 4; return [png.data[i], png.data[i + 1], png.data[i + 2]]; };
  const green = ([r, g, b]: number[]) => g > r + 25 && g > b + 10;
  const off: string[] = [];
  for (const [x, y, nx, ny] of pts) {
    // Along the normal: where the green line starts and ends, and where the track (anything not paper) ends each side.
    const at = (k: number) => px(x + nx * k, y + ny * k);
    const paper = ([r, g, b]: number[]) => r > 236 && g > 232 && b > 222;
    const ks = Array.from({ length: 81 }, (_, i) => (i - 40) / 2);
    const gk = ks.filter((k) => green(at(k)));
    if (!gk.length) { off.push(`(${Math.round(x)},${Math.round(y)}) no green line`); continue; }
    let lo = Math.min(...gk), hi = Math.max(...gk);
    while (lo > -20 && !paper(at(lo - 0.5))) lo -= 0.5;
    while (hi < 20 && !paper(at(hi + 0.5))) hi += 0.5;
    const greenMid = (Math.min(...gk) + Math.max(...gk)) / 2, trackMid = (lo + hi) / 2;
    if (Math.abs(greenMid - trackMid) > 3) off.push(`(${Math.round(x)},${Math.round(y)}) green ${greenMid.toFixed(1)} vs track ${trackMid.toFixed(1)}`);
  }
  expect(off, 'the green line strays from the middle of the track').toEqual([]);
});

for (const o of ['landscape', 'portrait'] as const) {
  test(`sensei: the correction connector meets the bubble and the rule, with an arrowhead (${o})`, async ({ page }) => {
    await open(page, o);
    await seekEnd(page, 'sensei');
    const g = await page.evaluate(() => {
      const root = [...document.querySelectorAll('*')].find((e) => e.shadowRoot)!.shadowRoot!;
      const to = root.querySelector<SVGPathElement>('.sensei-to')!;
      const r = (el: Element) => el.getBoundingClientRect();
      const s = r(to), b = r(root.querySelector('.sensei-b')!), rule = r(root.querySelector('.sensei-rule')!);
      return { gapLeft: s.left - b.right, gapRight: rule.left - s.right, scale: b.width / root.querySelector<HTMLElement>('.sensei-b')!.offsetWidth,
        subpaths: (to.getAttribute('d')!.match(/M/g) ?? []).length };
    });
    expect(Math.abs(g.gapLeft) / g.scale, 'gap to the bubble').toBeLessThanOrEqual(12);
    expect(Math.abs(g.gapRight) / g.scale, 'gap to the rule').toBeLessThanOrEqual(12);
    expect(g.subpaths, 'an arrowhead drawn with the line').toBeGreaterThan(1);
  });
}

test('sensei: the plan-step circles sit on top of the work line', async ({ page }) => {
  await open(page, 'landscape');
  await seekEnd(page, 'sensei');
  const after = await page.evaluate(() => {
    const root = [...document.querySelectorAll('*')].find((e) => e.shadowRoot)!.shadowRoot!;
    const work = root.querySelector('.sensei-work')!;
    const steps = [...root.querySelectorAll('.sensei-step')];
    return { n: steps.length, over: steps.filter((s) => work.compareDocumentPosition(s) & Node.DOCUMENT_POSITION_FOLLOWING).length };
  });
  expect(after.n).toBe(5);
  expect(after.over).toBe(5);
});
