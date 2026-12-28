import { test, expect, type Page } from '@playwright/test';

// Stop Repeating Yourself: the placement defects from the film review (2026-12-28), checked on the rendered frame.
type ShowApi = { meta: { scenes: { id: string; start: number; dur: number }[] }; ready: Promise<unknown>; seek: (t: number) => Promise<void> };
type Box = { left: number; right: number; top: number; bottom: number; cx: number };

async function open(page: Page, o: 'landscape' | 'portrait', scene: string, at = 1) {
  await page.setViewportSize(o === 'landscape' ? { width: 1920, height: 1080 } : { width: 1080, height: 1920 });
  await page.goto(`/show/stop-repeating-yourself?capture=1&o=${o}`);
  await page.waitForFunction(() => (window as unknown as { __show?: { ready: unknown } }).__show?.ready);
  await page.evaluate(() => (window as unknown as { __show: ShowApi }).__show.ready);
  await page.evaluate(
    ([id, at]) => {
      const show = (window as unknown as { __show: ShowApi }).__show;
      const s = show.meta.scenes.find((x) => x.id === id)!;
      return show.seek(s.start + Math.min(s.dur * at, s.dur - 0.15));
    },
    [scene, at] as const,
  );
}

// Boxes of the elements matching a selector inside the scene's shadow root.
const boxes = (page: Page, sel: string) =>
  page.evaluate((sel) => {
    const host = [...document.querySelectorAll<HTMLElement>('*')].find((e) => e.shadowRoot)!;
    return [...host.shadowRoot!.querySelectorAll(sel)].map((e) => {
      const r = e.getBoundingClientRect();
      return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, cx: (r.left + r.right) / 2 };
    });
  }, sel) as Promise<Box[]>;

const meets = (a: Box, b: Box) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

// Points of the wires matching a selector that run under a box (8 px of slack for the stroke).
const wireHits = (page: Page, sel: string, box: Box) =>
  page.evaluate(
    ([sel, box]) => {
      const host = [...document.querySelectorAll<HTMLElement>('*')].find((e) => e.shadowRoot)!;
      const out: number[][] = [];
      for (const w of host.shadowRoot!.querySelectorAll<SVGPathElement>(sel)) {
        const m = w.getScreenCTM()!, len = w.getTotalLength();
        for (let i = 0; i <= 200; i++) {
          const p = w.getPointAtLength((len * i) / 200).matrixTransform(m);
          if (p.x > box.left - 8 && p.x < box.right + 8 && p.y > box.top - 8 && p.y < box.bottom + 8) out.push([Math.round(p.x), Math.round(p.y)]);
        }
      }
      return out;
    },
    [sel, box] as const,
  );

// Other films are edited while these run; a hot reload mid-test is retried.
test.describe.configure({ retries: 2 });

for (const o of ['landscape', 'portrait'] as const)
  test.describe(`stop-repeating-yourself ${o}`, () => {
    test('repeat: the ×2 and ×3 badges leave the bubble text uncovered', async ({ page }) => {
      await open(page, o, 'repeat');
      const pairs = await page.evaluate(() => {
        const host = [...document.querySelectorAll<HTMLElement>('*')].find((e) => e.shadowRoot)!;
        return [...host.shadowRoot!.querySelectorAll('.repeat-n')].map((n) => {
          const range = document.createRange();
          range.selectNodeContents(n.parentElement!.firstChild!);
          const t = range.getBoundingClientRect(), b = n.getBoundingClientRect();
          return { text: { left: t.left, right: t.right, top: t.top, bottom: t.bottom }, badge: { left: b.left, right: b.right, top: b.top, bottom: b.bottom } };
        });
      });
      expect(pairs).toHaveLength(2);
      for (const { text, badge } of pairs) expect(meets(text as Box, badge as Box), 'badge over the text').toBe(false);
    });

    test('rules: the Next session tag stays clear of the frame edge and of the fan-in wires', async ({ page }) => {
      await open(page, o, 'rules');
      const [tag] = await boxes(page, '.rules-tag');
      const width = o === 'landscape' ? 1920 : 1080;
      expect(width - tag.right, 'right gutter').toBeGreaterThanOrEqual(60);
      const hits = await wireHits(page, '.rules-wire', tag);
      expect(hits, 'wire points under the tag').toEqual([]);
    });

    test('depth: each gap label is centred under its reviewer tile, below it, clear of the wires', async ({ page }) => {
      await open(page, o, 'depth');
      const tiles = await boxes(page, '.depth-rev');
      const flags = await boxes(page, '.depth-flag');
      expect(flags).toHaveLength(3);
      flags.forEach((f, i) => {
        expect(Math.abs(f.cx - tiles[i].cx), `flag ${i} centred`).toBeLessThan(4);
        expect(f.top, `flag ${i} below its tile`).toBeGreaterThanOrEqual(tiles[i].bottom);
      });
      for (const f of flags) expect(await wireHits(page, '.depth-wire', f), 'wire points under a gap label').toEqual([]);
    });

    test('measure: the verdict is centred under the after bars', async ({ page }) => {
      await open(page, o, 'measure');
      const bars = await boxes(page, '.measure-bar');
      const after = bars.slice(7);
      const mid = (Math.min(...after.map((b) => b.left)) + Math.max(...after.map((b) => b.right))) / 2;
      const [v] = await boxes(page, '.measure-verdict');
      expect(Math.abs(v.cx - mid)).toBeLessThan(6);
    });
  });
