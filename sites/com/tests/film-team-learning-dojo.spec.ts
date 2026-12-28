import { test, expect, type Page } from '@playwright/test';

// Learn It Once (team-learning-dojo): the geometry the film review found wrong (2026-12-28), checked in the page.
// - share: the fly wire leaves the Share button and lands on the dōjō card's edge, not beside the button and not
//   on the card's label.
// - constitution: the four pack cards are one size with even gaps, and the rule texts share a left edge (the tier
//   badges are one width).
const SLUG = 'team-learning-dojo';
type ShowApi = { meta: { scenes: { id: string; start: number; dur: number }[] }; ready: Promise<unknown>; seek: (t: number) => Promise<void> };
type Box = { left: number; right: number; top: number; bottom: number; width: number; height: number };

async function sceneEnd(page: Page, o: 'landscape' | 'portrait', id: string) {
  await page.setViewportSize(o === 'landscape' ? { width: 1920, height: 1080 } : { width: 1080, height: 1920 });
  await page.goto(`/show/${SLUG}?capture=1&o=${o}`);
  await page.waitForFunction(() => (window as unknown as { __show?: { ready: unknown } }).__show?.ready);
  await page.evaluate(async (id) => {
    const show = (window as unknown as { __show: ShowApi }).__show;
    await show.ready;
    const s = show.meta.scenes.find((x) => x.id === id)!;
    await show.seek(s.start + s.dur - 0.15);
  }, id);
}

for (const o of ['landscape', 'portrait'] as const) {
  test(`share: the fly wire runs from the Share button to the dōjō card's edge (${o})`, async ({ page }) => {
    await sceneEnd(page, o, 'share');
    const g = await page.evaluate(() => {
      const root = [...document.querySelectorAll('*')].find((e) => e.shadowRoot)!.shadowRoot!;
      const box = (r: DOMRect) => ({ left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height });
      const path = root.querySelector('.share-fly') as SVGPathElement;
      const m = path.getScreenCTM()!;
      const at = (u: number) => { const p = path.getPointAtLength(u * path.getTotalLength()); return { x: m.a * p.x + m.c * p.y + m.e, y: m.b * p.x + m.d * p.y + m.f }; };
      const dojo = root.querySelector('.share-dojo')!;
      const range = document.createRange();
      range.selectNodeContents(dojo);
      return { a: at(0), b: at(1), btn: box(root.querySelector('.share-btn')!.getBoundingClientRect()), dojo: box(dojo.getBoundingClientRect()), label: box(range.getBoundingClientRect()), stroke: 5 * m.a };
    });
    const { a, b, btn, dojo, label } = g as { a: { x: number; y: number }; b: { x: number; y: number }; btn: Box; dojo: Box; label: Box };
    const tol = 2 + g.stroke;
    // Starts on the button's right edge, within its height.
    expect(Math.abs(a.x - btn.right), `wire starts at x=${a.x.toFixed(0)}, button ends at ${btn.right.toFixed(0)}`).toBeLessThanOrEqual(tol);
    expect(a.y).toBeGreaterThan(btn.top);
    expect(a.y).toBeLessThan(btn.bottom);
    // Ends on the card's border, within its span, and not on the label.
    const onEdge = (Math.abs(b.x - dojo.left) <= tol || Math.abs(b.x - dojo.right) <= tol) && b.y > dojo.top && b.y < dojo.bottom
      || (Math.abs(b.y - dojo.top) <= tol || Math.abs(b.y - dojo.bottom) <= tol) && b.x > dojo.left && b.x < dojo.right;
    expect(onEdge, `wire ends at ${b.x.toFixed(0)},${b.y.toFixed(0)}; card [${dojo.left.toFixed(0)},${dojo.top.toFixed(0)} – ${dojo.right.toFixed(0)},${dojo.bottom.toFixed(0)}]`).toBe(true);
    const onLabel = b.x > label.left - tol && b.x < label.right + tol && b.y > label.top - tol && b.y < label.bottom + tol;
    expect(onLabel, 'wire ends on the "Your dōjō" label').toBe(false);
  });

  test(`constitution: pack cards one size, evenly spaced; rule texts share a left edge (${o})`, async ({ page }) => {
    await sceneEnd(page, o, 'constitution');
    const g = await page.evaluate(() => {
      const root = [...document.querySelectorAll('*')].find((e) => e.shadowRoot)!.shadowRoot!;
      const packs = [...root.querySelectorAll('.constitution-pack')].map((p) => p.getBoundingClientRect());
      const texts = [...root.querySelectorAll('.constitution-r')].map((r) => {
        const range = document.createRange();
        range.selectNodeContents(r.lastChild!);
        return range.getClientRects()[0].left;
      });
      return { heights: packs.map((r) => r.height), gaps: packs.slice(1).map((r, i) => r.top - packs[i].bottom), texts };
    });
    const spread = (xs: number[]) => Math.max(...xs) - Math.min(...xs);
    expect(spread(g.heights), `pack heights ${g.heights.map((h) => h.toFixed(0))}`).toBeLessThanOrEqual(1);
    expect(spread(g.gaps), `pack gaps ${g.gaps.map((h) => h.toFixed(0))}`).toBeLessThanOrEqual(1);
    expect(spread(g.texts), `rule text left edges ${g.texts.map((h) => h.toFixed(0))}`).toBeLessThanOrEqual(1);
  });
}
