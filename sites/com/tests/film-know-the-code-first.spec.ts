import { test, expect, type Page } from '@playwright/test';

// know-the-code-first, the film review of 2026-12-28 (issues know-the-code-first#1, #2, #4): overlaps read off the
// rendered scene.
type Orientation = 'landscape' | 'portrait';
type ShowApi = { meta: { scenes: { id: string; start: number; dur: number }[] }; ready: Promise<unknown>; seek: (t: number) => Promise<void> };

async function open(page: Page, o: Orientation) {
  await page.setViewportSize(o === 'landscape' ? { width: 1920, height: 1080 } : { width: 1080, height: 1920 });
  await page.goto(`/show/know-the-code-first?capture=1&o=${o}`);
  await page.waitForFunction(() => (window as unknown as { __show?: { ready: unknown } }).__show?.ready);
  await page.evaluate(() => (window as unknown as { __show: ShowApi }).__show.ready);
}
async function atEnd(page: Page, scene: string) {
  await page.evaluate((scene) => {
    const show = (window as unknown as { __show: ShowApi }).__show;
    const s = show.meta.scenes.find((x) => x.id === scene)!;
    return show.seek(s.start + s.dur - 0.15);
  }, scene);
}

for (const o of ['landscape', 'portrait'] as const) {
  test(`map: the limits.ts label clears the symbols (${o})`, async ({ page }) => {
    await open(page, o);
    await atEnd(page, 'map');
    const hits = await page.evaluate(() => {
      const root = [...document.querySelectorAll('*')].find((e) => e.shadowRoot)!.shadowRoot!;
      const l2 = root.querySelector('.map-l2')!;
      const label = [...l2.querySelectorAll<SVGTextElement>('text')].find((x) => x.textContent === 'limits.ts')!.getBBox();
      return [...l2.querySelectorAll<SVGRectElement>(':scope > g > rect')].map((r) => r.getBBox())
        .filter((b) => label.x < b.x + b.width && b.x < label.x + label.width && label.y < b.y + b.height && b.y < label.y + label.height).length;
    });
    expect(hits, 'symbol boxes under the limits.ts label').toBe(0);
  });

  test(`drift: the mismatch cross shows whole, above the cards (${o})`, async ({ page }) => {
    await open(page, o);
    await atEnd(page, 'drift');
    const hidden = await page.evaluate(() => {
      const root = [...document.querySelectorAll('*')].find((e) => e.shadowRoot)!.shadowRoot!;
      const r = root.querySelector('.drift-x')!.getBoundingClientRect();
      // The centre and the four points 40% of the way out towards the edges of the cross's circle.
      const pts = [[0, 0], [-0.4, 0], [0.4, 0], [0, -0.4], [0, 0.4]].map(([dx, dy]) => [r.left + r.width * (0.5 + dx), r.top + r.height * (0.5 + dy)]);
      return pts.filter(([x, y]) => !root.elementFromPoint(x, y)?.closest('.drift-x')).length;
    });
    expect(hidden, 'points of the cross covered by something').toBe(0);
  });

  test(`coupling: callouts sit off the wires, the co-change arc off the ui-jobs band (${o})`, async ({ page }) => {
    await open(page, o);
    await atEnd(page, 'coupling');
    const r = await page.evaluate(() => {
      const root = [...document.querySelectorAll('*')].find((e) => e.shadowRoot)!.shadowRoot!;
      const pts = (p: SVGPathElement) => {
        const m = p.getScreenCTM()!, L = p.getTotalLength(), out: DOMPoint[] = [];
        for (let k = 0; k <= 200; k++) out.push(p.getPointAtLength((L * k) / 200).matrixTransform(m));
        return out;
      };
      const mods = [...root.querySelectorAll('.coupling-m rect')].map((x) => x.getBoundingClientRect());
      const inMod = (q: DOMPoint) => mods.some((b) => q.x >= b.left && q.x <= b.right && q.y >= b.top && q.y <= b.bottom);
      const paths = [...root.querySelectorAll<SVGPathElement>('.coupling-b, .coupling-up, .coupling-cy, .coupling-hid')];
      const onTags = [...root.querySelectorAll<HTMLElement>('.coupling-cam .tag')].flatMap((tag) => {
        const b = tag.getBoundingClientRect();
        return paths.filter((p) => pts(p).some((q) => !inMod(q) && q.x > b.left - 4 && q.x < b.right + 4 && q.y > b.top - 4 && q.y < b.bottom + 4))
          .map((p) => `${tag.textContent} on ${p.getAttribute('class')} ${p.getAttribute('d')!.slice(0, 24)}`);
      });
      // The ui-jobs band is the second plain band; the co-change arc must keep clear of it outside the boxes.
      const band = pts(root.querySelectorAll<SVGPathElement>('.coupling-b')[1]);
      const scale = root.querySelector('.coupling-m rect')!.getBoundingClientRect().width / 200;
      const near = pts(root.querySelector<SVGPathElement>('.coupling-hid')!).filter((q) => !inMod(q))
        .map((q) => Math.min(...band.map((b) => Math.hypot(b.x - q.x, b.y - q.y))) / scale);
      return { onTags, closest: Math.min(...near) };
    });
    expect(r.onTags).toEqual([]);
    expect(r.closest, 'closest approach of the co-change arc to the ui-jobs band, stage px').toBeGreaterThan(20);
  });
}
