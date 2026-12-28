import { test, expect, type Page } from '@playwright/test';

// What Sensei Sees (what-sensei-captures): the geometry the film review found wrong (2026-12-28), checked in the page.
// - share: the fly wire leaves the Share button and lands on the dōjō card's edge (not beside the button, not on its label).
// - sessions: the connector bar touches the event list and the summary card; the card's eyebrow is one line.
// - streams: each source description keeps a bottom padding inside its card.
// - local: the Events / Sessions / Graph / Usage chips sit centred in the "Your machine" box.
// - graph: no edge runs through a file label.
const SLUG = 'what-sensei-captures';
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
    expect(Math.abs(a.x - btn.right), `wire starts at x=${a.x.toFixed(0)}, button ends at ${btn.right.toFixed(0)}`).toBeLessThanOrEqual(tol);
    expect(a.y).toBeGreaterThan(btn.top);
    expect(a.y).toBeLessThan(btn.bottom);
    const onEdge = (Math.abs(b.x - dojo.left) <= tol || Math.abs(b.x - dojo.right) <= tol) && b.y > dojo.top && b.y < dojo.bottom
      || (Math.abs(b.y - dojo.top) <= tol || Math.abs(b.y - dojo.bottom) <= tol) && b.x > dojo.left && b.x < dojo.right;
    expect(onEdge, `wire ends at ${b.x.toFixed(0)},${b.y.toFixed(0)}; card [${dojo.left.toFixed(0)},${dojo.top.toFixed(0)} – ${dojo.right.toFixed(0)},${dojo.bottom.toFixed(0)}]`).toBe(true);
    const onLabel = b.x > label.left - tol && b.x < label.right + tol && b.y > label.top - tol && b.y < label.bottom + tol;
    expect(onLabel, 'wire ends on the "Your dōjō" label').toBe(false);
  });

  test(`streams: each source description keeps its bottom padding (${o})`, async ({ page }) => {
    await sceneEnd(page, o, 'streams');
    const pads = await page.evaluate(() => {
      const root = [...document.querySelectorAll('*')].find((e) => e.shadowRoot)!.shadowRoot!;
      return [...root.querySelectorAll('.streams-src')].map((c) => {
        const r = c.getBoundingClientRect(), range = document.createRange();
        range.selectNodeContents(c.querySelector('p')!);
        const text = range.getBoundingClientRect(), top = c.querySelector('h4')!.getBoundingClientRect().top;
        // Bottom padding, against the top padding above the heading, in the same (scaled) pixels.
        return { bottom: r.bottom - text.bottom, top: top - r.top };
      });
    });
    for (const p of pads) expect(p.bottom, `bottom padding ${p.bottom.toFixed(0)} vs top ${p.top.toFixed(0)}`).toBeGreaterThanOrEqual(p.top * 0.8);
  });

  test(`local: the chip row is centred in the machine box (${o})`, async ({ page }) => {
    await sceneEnd(page, o, 'local');
    const g = await page.evaluate(() => {
      const root = [...document.querySelectorAll('*')].find((e) => e.shadowRoot)!.shadowRoot!;
      const chips = [...root.querySelectorAll('.local-db span')].map((c) => c.getBoundingClientRect());
      const box = root.querySelector('.local-box')!.getBoundingClientRect();
      return { chips: (chips[0].left + chips[chips.length - 1].right) / 2, box: (box.left + box.right) / 2 };
    });
    expect(Math.abs(g.chips - g.box), `chip centre ${g.chips.toFixed(0)}, box centre ${g.box.toFixed(0)}`).toBeLessThanOrEqual(2);
  });

  test(`graph: no edge runs through a file label (${o})`, async ({ page }) => {
    await sceneEnd(page, o, 'graph');
    const hits = await page.evaluate(() => {
      const root = [...document.querySelectorAll('*')].find((e) => e.shadowRoot)!.shadowRoot!;
      const pad = 4;
      const labels = [...root.querySelectorAll('.graph-n text')].map((el) => ({ name: el.textContent!, r: (el as SVGTextElement).getBBox() }));
      const crosses = (x1: number, y1: number, x2: number, y2: number, r: DOMRect) => {
        const [l, t, rr, b] = [r.x - pad, r.y - pad, r.x + r.width + pad, r.y + r.height + pad];
        for (let i = 0; i <= 200; i++) {
          const x = x1 + ((x2 - x1) * i) / 200, y = y1 + ((y2 - y1) * i) / 200;
          if (x > l && x < rr && y > t && y < b) return true;
        }
        return false;
      };
      const out: string[] = [];
      for (const e of root.querySelectorAll('.graph-e')) {
        const [x1, y1, x2, y2] = ['x1', 'y1', 'x2', 'y2'].map((k) => +e.getAttribute(k)!);
        for (const lb of labels) if (crosses(x1, y1, x2, y2, lb.r)) out.push(`edge ${e.getAttribute('data-a')}-${e.getAttribute('data-b')} crosses "${lb.name}"`);
      }
      return out;
    });
    expect(hits).toEqual([]);
  });
}

test('sessions: the connector touches the event list and the card; the eyebrow is one line', async ({ page }) => {
  await sceneEnd(page, 'landscape', 'sessions');
  const g = await page.evaluate(() => {
    const root = [...document.querySelectorAll('*')].find((e) => e.shadowRoot)!.shadowRoot!;
    const ar = root.querySelector('.sessions-ar') as SVGPathElement;
    const m = ar.getScreenCTM()!;
    const pt = (u: number) => { const p = ar.getPointAtLength(u * ar.getTotalLength()); return m.a * p.x + m.e; };
    const cap = (6 / 2) * m.a; // round caps reach half the stroke past each end
    const list = Math.max(...[...root.querySelectorAll('.sessions-ev')].map((e) => e.getBoundingClientRect().right));
    const h4 = root.querySelector('.sessions-sum h4')!;
    return { from: pt(0) - cap, to: pt(1) + cap, list, card: root.querySelector('.sessions-sum')!.getBoundingClientRect().left,
      eyebrowLines: Math.round(h4.getBoundingClientRect().height / parseFloat(getComputedStyle(h4).lineHeight || '0') || 0), h4h: h4.getBoundingClientRect().height, fs: parseFloat(getComputedStyle(h4).fontSize) };
  });
  expect(Math.abs(g.from - g.list), `bar starts at ${g.from.toFixed(0)}, list ends at ${g.list.toFixed(0)}`).toBeLessThanOrEqual(2);
  expect(Math.abs(g.to - g.card), `bar ends at ${g.to.toFixed(0)}, card starts at ${g.card.toFixed(0)}`).toBeLessThanOrEqual(2);
  expect(g.h4h, 'the eyebrow wraps').toBeLessThan(g.fs * 1.02 * 1.6);
});
