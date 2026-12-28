import { test, expect, type Page } from '@playwright/test';

// working-with-ai-without-overload, the film review of 2026-12-28 (issues working-with-ai-without-overload#1, #2): geometry read off the
// rendered scene, in the stage's own pixels.
type Orientation = 'landscape' | 'portrait';
type ShowApi = { meta: { scenes: { id: string; start: number; dur: number }[] }; ready: Promise<unknown>; seek: (t: number) => Promise<void> };
type Box = { x: number; y: number; w: number; h: number };

async function open(page: Page, o: Orientation) {
  await page.setViewportSize(o === 'landscape' ? { width: 1920, height: 1080 } : { width: 1080, height: 1920 });
  await page.goto(`/show/working-with-ai-without-overload?capture=1&o=${o}`);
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
  test(`define: the cycle's arcs run between the tiles, never across one (${o})`, async ({ page }) => {
    await open(page, o);
    const into: string[] = [];
    const s = await page.evaluate(() => (window as unknown as { __show: ShowApi }).__show.meta.scenes.find((x) => x.id === 'define')!.dur);
    for (const at of [s * 0.25, s * 0.45, s - 0.15]) {
      await seek(page, 'define', at);
      into.push(...(await page.evaluate((at) => {
        const root = [...document.querySelectorAll('*')].find((e) => e.shadowRoot)!.shadowRoot!;
        const faces = [...root.querySelectorAll('.define-st-n-face')].map((f) => f.getBoundingClientRect());
        const out: string[] = [];
        root.querySelectorAll<SVGPathElement>('.define-arc').forEach((p, i) => {
          const m = p.getScreenCTM()!, n = p.getTotalLength();
          for (let k = 0; k <= 60; k++) {
            const q = p.getPointAtLength((n * k) / 60).matrixTransform(m);
            const f = faces.findIndex((r) => q.x > r.left && q.x < r.right && q.y > r.top && q.y < r.bottom);
            if (f >= 0) { out.push(`arc ${i} enters tile ${f} at ${at.toFixed(1)} s`); break; }
          }
        });
        return out;
      }, at)));
    }
    expect(into).toEqual([]);
  });
}

test('build: each station tag hangs below its tile, and the bottom tag keeps clear of the frame (landscape)', async ({ page }) => {
  await open(page, 'landscape');
  await seek(page, 'build', -0.15);
  const faces = await boxes(page, '.build-st-n-face');
  const tags = await boxes(page, '.cyc-tag');
  expect(tags.length).toBe(6);
  tags.forEach((t, i) => {
    expect(faces.filter((f) => meets(t, f)), `tag ${i}`).toEqual([]);
    // Below the face and its shadow (12 px under the tile at scale).
    expect(t.y, `tag ${i}`).toBeGreaterThanOrEqual(faces[i].y + faces[i].h + 12);
    expect(t.y + t.h, `tag ${i}`).toBeLessThanOrEqual(1080 - 48);
  });
});

test('define and build: an arc not yet drawn leaves no dot of its round cap', async ({ page }) => {
  await open(page, 'landscape');
  const dots: string[] = [];
  for (const [scene, cls] of [['define', '.define-arc'], ['build', '.build-arc']] as const)
    for (let t = 0; t <= 18; t += 0.5) {
      await seek(page, scene, t);
      const arcs = await page.evaluate((cls) => {
        const root = [...document.querySelectorAll('*')].find((e) => e.shadowRoot)!.shadowRoot!;
        return [...root.querySelectorAll<SVGPathElement>(cls)].map((p) => ({ drawn: 1 - Number(p.style.strokeDashoffset || 1), shown: Number(getComputedStyle(p).opacity) }));
      }, cls);
      arcs.forEach((a, i) => { if (a.drawn <= 0.001 && a.shown > 0) dots.push(`${scene} arc ${i} at ${t} s`); });
    }
  expect(dots).toEqual([]);
});
