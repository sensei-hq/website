import { test, expect, type Page } from '@playwright/test';

// short-seed-data-as-code, the film review of 2026-12-28 (issue short-seed-data-as-code#1): the import scene's two
// connectors meet the '$ dbd import' pill and the cards at their edges, and never run through the pill.
type Orientation = 'landscape' | 'portrait';
type ShowApi = { meta: { scenes: { id: string; start: number; dur: number }[] }; ready: Promise<unknown>; seek: (t: number) => Promise<void> };

async function open(page: Page, o: Orientation) {
  await page.setViewportSize(o === 'landscape' ? { width: 1920, height: 1080 } : { width: 1080, height: 1920 });
  await page.goto(`/show/short-seed-data-as-code?capture=1&o=${o}`);
  await page.waitForFunction(() => (window as unknown as { __show?: { ready: unknown } }).__show?.ready);
  await page.evaluate(() => (window as unknown as { __show: ShowApi }).__show.ready);
}

for (const o of ['landscape', 'portrait'] as const) {
  test(`import: the connectors stop at the pill and the cards (${o})`, async ({ page }) => {
    await open(page, o);
    await page.evaluate(() => {
      const show = (window as unknown as { __show: ShowApi }).__show;
      const s = show.meta.scenes.find((x) => x.id === 'import')!;
      return show.seek(s.start + s.dur - 0.15);
    });
    const r = await page.evaluate(() => {
      const root = [...document.querySelectorAll('*')].find((e) => e.shadowRoot)!.shadowRoot!;
      const rect = (sel: string) => root.querySelector(sel)!.getBoundingClientRect();
      const ends = (sel: string) => {
        const p = root.querySelector<SVGPathElement>(sel)!, m = p.getScreenCTM()!;
        return [p.getPointAtLength(0).matrixTransform(m).y, p.getPointAtLength(p.getTotalLength()).matrixTransform(m).y];
      };
      const file = rect('.import-file'), chip = rect('.import-chip'), proc = rect('.import-proc');
      const k = file.width / 640;
      return { k, file: file.bottom, chipTop: chip.top, chipBottom: chip.bottom, proc: proc.top, w1: ends('.import-w1'), w2: ends('.import-w2') };
    });
    const px = (v: number) => Math.abs(v) / r.k; // stage px to board px
    expect(px(r.w1[0] - r.file), 'w1 start vs file card bottom').toBeLessThanOrEqual(3);
    expect(px(r.w1[1] - r.chipTop), 'w1 end vs pill top').toBeLessThanOrEqual(3);
    expect(r.w2[0], 'w2 starts inside the pill').toBeGreaterThanOrEqual(r.chipBottom - 1);
    expect(px(r.w2[0] - r.chipBottom), 'w2 start vs pill bottom').toBeLessThanOrEqual(3);
    expect(px(r.w2[1] - r.proc), 'w2 end vs proc card top').toBeLessThanOrEqual(3);
  });
}
