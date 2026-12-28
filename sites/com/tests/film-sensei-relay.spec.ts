import { test, expect, type Page } from '@playwright/test';

// sensei-relay, the film review of 2026-12-28 (issues sensei-relay#1, #2, #3, #4, #6, #7): geometry read off the
// rendered scene, in the stage's own pixels.
type Orientation = 'landscape' | 'portrait';
type ShowApi = { meta: { scenes: { id: string; start: number; dur: number }[] }; ready: Promise<unknown>; seek: (t: number) => Promise<void> };
type Box = { x: number; y: number; w: number; h: number };

async function open(page: Page, o: Orientation) {
  await page.setViewportSize(o === 'landscape' ? { width: 1920, height: 1080 } : { width: 1080, height: 1920 });
  await page.goto(`/show/sensei-relay?capture=1&o=${o}`);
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

test('review: no wire runs through the headline or its sub (landscape)', async ({ page }) => {
  await open(page, 'landscape');
  await seek(page, 'review', -0.15);
  const hits = await page.evaluate(() => {
    const root = [...document.querySelectorAll('*')].find((e) => e.shadowRoot)!.shadowRoot!;
    const lines: DOMRect[] = [];
    for (const el of root.querySelectorAll('.review-line, .review-sub')) {
      // Each text node's own line boxes (a range over the element skips text inside nested inline-blocks).
      const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      for (let n = walk.nextNode(); n; n = walk.nextNode()) {
        const r = document.createRange();
        r.selectNodeContents(n);
        lines.push(...r.getClientRects());
      }
    }
    const out: string[] = [];
    for (const p of root.querySelectorAll<SVGPathElement>('.review-wire')) {
      const m = p.getScreenCTM()!, n = p.getTotalLength();
      for (let k = 0; k <= 200; k++) {
        const q = p.getPointAtLength((n * k) / 200).matrixTransform(m);
        // The line box crops the ascenders (line-height 1.08): pad it so a wire over a 't' still counts.
        if (lines.some((l) => q.x >= l.left - 8 && q.x <= l.right + 8 && q.y >= l.top - 16 && q.y <= l.bottom + 8)) out.push(`${Math.round(q.x)},${Math.round(q.y)}`);
      }
    }
    return out;
  });
  expect(hits).toEqual([]);
});

for (const o of ['landscape', 'portrait'] as const) {
  test(`review: the metrics gate clears the controller and its goal badge (${o})`, async ({ page }) => {
    await open(page, o);
    await seek(page, 'review', -0.15);
    const [gate] = await boxes(page, '.review-gate');
    const [ctl] = await boxes(page, '.review-ctl');
    const [goal] = await boxes(page, '.review-goal');
    const [met] = await boxes(page, '.review-met');
    expect(meets(gate, ctl)).toBe(false);
    expect(meets(gate, goal)).toBe(false);
    expect(meets(gate, met)).toBe(false);
    if (o === 'landscape') expect(gate.y).toBeGreaterThanOrEqual(48);
  });

  test(`register: no tag sits on a node, none on the frame's bottom edge (${o})`, async ({ page }) => {
    await open(page, o);
    await seek(page, 'register', -0.15);
    const tags = await boxes(page, '.register-tag');
    // The tile face of each node (its second rect), not the shadow below it.
    const faces = await boxes(page, '.register-node > rect:nth-of-type(2), .register-ctl > rect:nth-of-type(2)');
    const H = o === 'landscape' ? 1080 : 1920;
    expect(faces.length).toBe(7);
    for (const t of tags) {
      expect(faces.filter((f) => meets(t, f)), `tag at ${Math.round(t.x)},${Math.round(t.y)}`).toEqual([]);
      expect(t.y + t.h).toBeLessThanOrEqual(H - 16);
    }
  });

  test(`handover: the New controller tag clears every node (${o})`, async ({ page }) => {
    await open(page, o);
    await seek(page, 'handover', 3.5);
    const [t3] = await boxes(page, '.handover-t3');
    const faces = await boxes(page, '.handover-node > rect:nth-of-type(2), .handover-cnode > rect:nth-of-type(2), .handover-nc > rect:nth-of-type(2)');
    expect(faces.filter((f) => meets(t3, f))).toEqual([]);
  });
}

test('register and review: the headline stands top-left, where dispatch has it (landscape)', async ({ page }) => {
  await open(page, 'landscape');
  const tops: Record<string, Box> = {};
  for (const s of ['dispatch', 'register', 'review']) {
    await seek(page, s, -0.15);
    [tops[s]] = await boxes(page, `.${s}-words`);
  }
  for (const s of ['register', 'review']) {
    expect(Math.abs(tops[s].y - tops.dispatch.y), s).toBeLessThan(4);
    expect(Math.abs(tops[s].x - tops.dispatch.x), s).toBeLessThan(4);
  }
});

test('portrait: the board vignette covers the whole frame, no band seam (every scene)', async ({ page }) => {
  await open(page, 'portrait');
  const scenes = await page.evaluate(() => (window as unknown as { __show: ShowApi }).__show.meta.scenes.map((s) => s.id));
  for (const s of scenes) {
    await seek(page, s, -0.15);
    const v = await page.evaluate(() => {
      const root = [...document.querySelectorAll('*')].find((e) => e.shadowRoot)!.shadowRoot!;
      return [...root.querySelectorAll('rect')]
        .filter((r) => /url\(["']?#[^)]*-v["']?\)/.test(r.getAttribute('fill') ?? '') && getComputedStyle(r).display !== 'none' && r.closest('[style*="display: none"], [style*="display:none"]') === null)
        .map((r) => {
          // What shows of it: its box cut by every clipping ancestor.
          let b = r.getBoundingClientRect();
          let x0 = b.left, y0 = b.top, x1 = b.right, y1 = b.bottom;
          for (let n = r.parentElement; n; n = n.parentElement) {
            if (getComputedStyle(n).overflow === 'hidden') {
              b = n.getBoundingClientRect();
              x0 = Math.max(x0, b.left); y0 = Math.max(y0, b.top); x1 = Math.min(x1, b.right); y1 = Math.min(y1, b.bottom);
            }
          }
          return [x0, y0, x1, y1].map(Math.round);
        });
    });
    expect(v.length, s).toBeGreaterThan(0);
    for (const [x0, y0, x1, y1] of v) expect([x0 <= 0, y0 <= 0, x1 >= 1080, y1 >= 1920], s).toEqual([true, true, true, true]);
  }
});
