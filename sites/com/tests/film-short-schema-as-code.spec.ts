import { test, expect, type Page } from '@playwright/test';

// short-schema-as-code, the film review of 2026-12-28 (issues short-schema-as-code#1, #2): the PR's check pill belongs
// to the diff card, and the 'vs' badge stands centred in the gap between the two cards.
type Orientation = 'landscape' | 'portrait';
type ShowApi = { meta: { scenes: { id: string; start: number; dur: number }[] }; ready: Promise<unknown>; seek: (t: number) => Promise<void> };
type Box = { x: number; y: number; w: number; h: number };

async function open(page: Page, o: Orientation) {
  await page.setViewportSize(o === 'landscape' ? { width: 1920, height: 1080 } : { width: 1080, height: 1920 });
  await page.goto(`/show/short-schema-as-code?capture=1&o=${o}`);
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
const boxes = (page: Page, sel: string) =>
  page.evaluate((sel) => {
    const root = [...document.querySelectorAll('*')].find((e) => e.shadowRoot)!.shadowRoot!;
    return [...root.querySelectorAll(sel)].map((e) => {
      const r = e.getBoundingClientRect();
      return { x: r.left, y: r.top, w: r.width, h: r.height };
    });
  }, sel) as Promise<Box[]>;

for (const o of ['landscape', 'portrait'] as const) {
  test(`pr: the check pill sits under the diff card, centred on it (${o})`, async ({ page }) => {
    await open(page, o);
    await atEnd(page, 'pr');
    const [card] = await boxes(page, '.pr-diff');
    const [tag] = await boxes(page, '.pr-tag');
    const k = card.w / 820; // stage px per board px
    expect(Math.abs(tag.x + tag.w / 2 - (card.x + card.w / 2)) / k, 'pill off the card centre, board px').toBeLessThan(4);
    const gap = (tag.y - (card.y + card.h)) / k;
    expect(gap, 'gap between card and pill, board px').toBeGreaterThan(16);
    expect(gap, 'gap between card and pill, board px').toBeLessThan(48);
  });

  test(`split: the vs badge is centred between the cards and clear of both (${o})`, async ({ page }) => {
    await open(page, o);
    await atEnd(page, 'split');
    const [code, schema] = await boxes(page, '.split-card');
    const [vs] = await boxes(page, '.split-vs');
    const k = code.w / 430;
    expect(Math.abs(vs.x + vs.w / 2 - (code.x + code.w + schema.x) / 2) / k, 'badge off the gap centre, board px').toBeLessThan(4);
    expect(Math.abs(vs.y + vs.h / 2 - (code.y + code.h / 2)) / k, 'badge off the cards’ middle, board px').toBeLessThan(4);
    // It may bridge the gap, but not reach the cards' rows (28 px of padding inside each card).
    expect(vs.x, 'badge into the CODE rows').toBeGreaterThan(code.x + code.w - 28 * k);
    expect(vs.x + vs.w, 'badge into the SCHEMA rows').toBeLessThan(schema.x + 28 * k);
  });
}
