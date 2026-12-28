import { test, expect, type Page } from '@playwright/test';

// short-local-and-cloud-models, the film review of 2026-12-28 (issues #1, #2) read off the rendered scene.
const SLUG = 'short-local-and-cloud-models';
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
// How visible an element is: its opacity times every ancestor's.
const seen = (page: Page, sel: string) =>
  page.evaluate((sel) => {
    const root = [...document.querySelectorAll("*")].find((e) => e.shadowRoot)!.shadowRoot!;
    return [...root.querySelectorAll(sel)].map((el) => {
      let o = 1;
      for (let n: Element | null = el; n; n = n.parentElement) o *= Number(getComputedStyle(n).opacity);
      return o;
    });
  }, sel);

test('laptop: the checklist keeps the side margin of the other scenes in portrait (#1)', async ({ page }) => {
  await open(page, 'portrait');
  await seek(page, 'laptop', -0.15);
  const right = Math.max(...(await boxes(page, '.laptop-list .chk')).map((c) => c.x + c.w));
  expect(1080 - right).toBeGreaterThanOrEqual(60);
});

// #2: an undrawn wire's round caps showed as stray dots on the board.
const wires: [string, string, number][] = [['hook', '.hook-w1', 1.6], ['hook', '.hook-w2', 2.0], ['socket', '.socket-w1', 2.0], ['socket', '.socket-w2', 2.3]];
for (const o of ['landscape', 'portrait'] as const)
  for (const [scene, wire, t0] of wires)
    test(`${scene}: ${wire} shows nothing before it starts drawing (${o}) (#2)`, async ({ page }) => {
      await open(page, o);
      await seek(page, scene, t0 - 0.2);
      expect(await seen(page, wire)).toEqual([0]);
      await seek(page, scene, -0.15);
      expect((await seen(page, wire))[0]).toBeGreaterThan(0.99);
    });
