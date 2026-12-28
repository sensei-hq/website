import { test, expect, type Page } from '@playwright/test';

// AI Security Essentials, film review 2026-12-28: what a frame-edge probe cannot see.
// - hook: the "Your data and systems" pill hid the two lower wires and their red entry dots on the ring.
// - layers: its heading sat vertically centred (eyebrow at y≈350) while the content scenes put theirs at the top.
type ShowApi = { meta: { scenes: { id: string; start: number; dur: number }[] }; ready: Promise<unknown>; seek: (t: number) => Promise<void> };
const SLUG = 'ai-security-essentials';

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

for (const o of ['landscape', 'portrait'] as const)
  test(`hook: the systems tag covers none of the wires or entry dots (${o})`, async ({ page }) => {
    await open(page, o);
    await seekEnd(page, 'hook');
    const hits = await page.evaluate(() => {
      const root = [...document.querySelectorAll('*')].find((e) => e.shadowRoot)!.shadowRoot!;
      const tag = root.querySelector('.hook-tag')!.getBoundingClientRect();
      const inside = (x: number, y: number) => x > tag.left && x < tag.right && y > tag.top && y < tag.bottom;
      const out: string[] = [];
      root.querySelectorAll<SVGCircleElement>('.hook-probe').forEach((c, i) => {
        const r = c.getBoundingClientRect();
        if (r.right > tag.left && r.left < tag.right && r.bottom > tag.top && r.top < tag.bottom) out.push(`probe ${i}`);
      });
      root.querySelectorAll<SVGPathElement>('.hook-wire').forEach((w, i) => {
        const m = w.getScreenCTM()!, L = w.getTotalLength();
        for (let k = 0; k <= 40; k++) {
          const p = w.getPointAtLength((L * k) / 40);
          if (inside(m.a * p.x + m.c * p.y + m.e, m.b * p.x + m.d * p.y + m.f)) { out.push(`wire ${i}`); break; }
        }
      });
      return out;
    });
    expect(hits).toEqual([]);
  });

test('layers: the heading sits where the content scenes put theirs', async ({ page }) => {
  await open(page, 'landscape');
  const eyebrowTop = async (id: string) => {
    await seekEnd(page, id);
    return page.evaluate((id) => {
      const root = [...document.querySelectorAll('*')].find((e) => e.shadowRoot)!.shadowRoot!;
      return Math.round(root.querySelector(`.${id}-head .eyebrow`)!.getBoundingClientRect().top);
    }, id);
  };
  const inject = await eyebrowTop('inject');
  expect(Math.abs((await eyebrowTop('layers')) - inject)).toBeLessThanOrEqual(4);
});
