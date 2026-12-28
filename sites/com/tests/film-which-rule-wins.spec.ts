import { test, expect, type Page } from '@playwright/test';

// Which Rule Wins: the placement defects from the film review (2026-12-28), checked on the rendered frame.
type ShowApi = { meta: { scenes: { id: string; start: number; dur: number }[] }; ready: Promise<unknown>; seek: (t: number) => Promise<void> };
type Box = { left: number; right: number; top: number; bottom: number; cx: number };

async function open(page: Page, o: 'landscape' | 'portrait', scene: string, at = 1) {
  await page.setViewportSize(o === 'landscape' ? { width: 1920, height: 1080 } : { width: 1080, height: 1920 });
  await page.goto(`/show/which-rule-wins?capture=1&o=${o}`);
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

// Other films are edited while these run; a hot reload mid-test is retried.
test.describe.configure({ retries: 2 });

for (const o of ['landscape', 'portrait'] as const)
  test.describe(`which-rule-wins ${o}`, () => {
    test('enforcement: the Flagged tag sits whole under the flagged rule, clear of the frame edge', async ({ page }) => {
      await open(page, o, 'enforcement');
      const [flag] = await boxes(page, '.enforcement-flag');
      const [b] = await boxes(page, '.enforcement-b');
      expect(Math.abs(flag.cx - b.cx), 'centred under the flagged rule').toBeLessThan(4);
      expect(flag.top, 'below the flagged rule').toBeGreaterThanOrEqual(b.bottom);
      expect((o === 'landscape' ? 1920 : 1080) - flag.right, 'right gutter').toBeGreaterThanOrEqual(48);
    });

    test('scope: the losing rule keeps its tags on one line each', async ({ page }) => {
      await open(page, o, 'scope');
      // Flex items stretch to one height, so count the lines each tag's text runs to.
      const lines = await page.evaluate(() => {
        const host = [...document.querySelectorAll<HTMLElement>('*')].find((e) => e.shadowRoot)!;
        return [...host.shadowRoot!.querySelectorAll('.scope-a > div:first-child > span')].map((s) => {
          const r = document.createRange();
          r.selectNodeContents(s);
          return new Set([...r.getClientRects()].map((c) => Math.round(c.top))).size;
        });
      });
      expect(lines).toEqual([1, 1]);
    });

    test('resolve: every tier badge shows its whole word, all badges one width', async ({ page }) => {
      await open(page, o, 'resolve');
      const fit = await page.evaluate(() => {
        const host = [...document.querySelectorAll<HTMLElement>('*')].find((e) => e.shadowRoot)!;
        return [...host.shadowRoot!.querySelectorAll<HTMLElement>('.resolve-r i')].map((i) => [i.textContent, i.scrollWidth, i.clientWidth]);
      });
      for (const [word, need, has] of fit) expect(need, `${word} badge`).toBeLessThanOrEqual(has as number);
      expect(new Set(fit.map((f) => f[2])).size).toBe(1);
    });

    test('packs: tier badges and first rules line up across each row', async ({ page }) => {
      await open(page, o, 'packs');
      const badges = await boxes(page, '.packs-p i');
      const firsts = await boxes(page, '.packs-p p:first-of-type');
      for (const row of [0, 1])
        for (const [name, list] of [['badge', badges], ['first rule', firsts]] as const) {
          const tops = list.slice(row * 4, row * 4 + 4).map((b) => Math.round(b.top));
          expect(Math.max(...tops) - Math.min(...tops), `row ${row} ${name} tops ${tops}`).toBeLessThan(2);
        }
    });
  });
