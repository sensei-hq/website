import { test, expect, type Page } from '@playwright/test';

// How AI Goes Wrong (short), film review 2026-12-28: each summary tag started at the column centre and ran right,
// because its pop track replaced the tag's translate(-50%,0). Each must sit centred under what it sums up.
type ShowApi = { meta: { scenes: { id: string; start: number; dur: number }[] }; ready: Promise<unknown>; seek: (t: number) => Promise<void> };
const SLUG = 'short-how-ai-goes-wrong';
// The tag and the element(s) it sits under.
const TAGS: [scene: string, tag: string, under: string][] = [
  ['hook', '.hook-tag', '.hook-tile'],
  ['patterns', '.patterns-tag', '.patterns-row'],
  ['sensei', '.sensei-tag', '.sensei-card'],
  ['prevent', '.prevent-tag', '.prevent-row'],
];

async function open(page: Page, o: 'landscape' | 'portrait') {
  await page.setViewportSize(o === 'landscape' ? { width: 1920, height: 1080 } : { width: 1080, height: 1920 });
  await page.goto(`/show/${SLUG}?capture=1&o=${o}`, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => (window as unknown as { __show?: { ready: unknown } }).__show?.ready);
  await page.evaluate(() => (window as unknown as { __show: ShowApi }).__show.ready);
  await page.evaluate(() => document.fonts.ready);
}

for (const o of ['landscape', 'portrait'] as const)
  test(`summary tags are centred under their column (${o})`, async ({ page }) => {
    await open(page, o);
    const off: string[] = [];
    for (const [id, tag, under] of TAGS) {
      await page.evaluate((id) => {
        const show = (window as unknown as { __show: ShowApi }).__show;
        const s = show.meta.scenes.find((x) => x.id === id)!;
        return show.seek(s.start + s.dur - 0.15);
      }, id);
      const d = await page.evaluate(([tag, under]) => {
        const root = [...document.querySelectorAll('*')].find((e) => e.shadowRoot)!.shadowRoot!;
        const t = root.querySelector(tag)!.getBoundingClientRect();
        const rs = [...root.querySelectorAll(under)].map((e) => e.getBoundingClientRect());
        const mid = (Math.min(...rs.map((r) => r.left)) + Math.max(...rs.map((r) => r.right))) / 2;
        return Math.round(t.left + t.width / 2 - mid);
      }, [tag, under]);
      if (Math.abs(d) > 8) off.push(`${id}: ${tag} is ${d}px off centre`);
    }
    expect(off).toEqual([]);
  });
