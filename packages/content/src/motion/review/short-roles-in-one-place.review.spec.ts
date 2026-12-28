import { describe, expect, it } from 'vitest';
import { jsonScene, lostCentring, sceneIds } from './review-centring.js';

// short-roles-in-one-place, film review 2026-12-28 (short-roles-in-one-place#2): the outcome cards on the right of
// 'two arrows' ('login', 'unauthorized') share one left edge, one width and one title size, and both wires run the
// same length from the status card's right edge to the outcome card's left edge.
const SLUG = 'short-roles-in-one-place';

describe(`${SLUG} two-arrows`, () => {
  const scene = jsonScene(SLUG, 'two-arrows');
  const html = scene.components.map((c) => c.html ?? '').join('');
  const cards = [...html.matchAll(/<div class='card ([^']+)' style='left:(\d+)px;top:(\d+)px'>/g)].map((m) => ({ cls: m[1], left: +m[2], top: +m[3] }));
  // The width and title size a card gets from the scene CSS: the base .two-card rule, then any modifier class.
  const prop = (cls: string, sel: string, name: string) => {
    let v: number | undefined;
    for (const m of scene.css.matchAll(/([^{}]+)\{([^}]*)\}/g)) {
      const s = m[1].trim(), got = new RegExp(`(?:^|;|\\s)${name}:\\s*([\\d.]+)px`).exec(m[2]);
      if (!got) continue;
      const parts = s.split(/\s+/), head = parts[0].split('.').filter(Boolean);
      if ((parts.slice(1).join(' ') || '') === sel && head.every((c) => cls.split(/\s+/).includes(c))) v = Number(got[1]);
    }
    return v;
  };
  const right = cards.filter((c) => c.left > 1200);
  const left = cards.filter((c) => c.left <= 1200);

  it('has two outcome cards with one left edge, width and title size', () => {
    expect(right).toHaveLength(2);
    expect(new Set(right.map((c) => c.left)).size).toBe(1);
    expect(new Set(right.map((c) => prop(c.cls, '', 'width'))).size).toBe(1);
    expect(new Set(right.map((c) => prop(c.cls, 'b', 'font-size'))).size).toBe(1);
  });

  it('runs both wires the same length, from the status card edge to the outcome card edge', () => {
    const wires = scene.components.filter((c) => c.type === 'wire') as unknown as { a: number[]; b: number[] }[];
    expect(wires).toHaveLength(2);
    expect(new Set(wires.map((w) => w.b[0] - w.a[0])).size, 'wire lengths').toBe(1);
    wires.forEach((w, i) => {
      expect(w.a[0]).toBe(left[i].left + prop(left[i].cls, '', 'width')!);
      expect(w.b[0]).toBe(right[i].left);
    });
  });
});

describe(SLUG, () => {
  it('keeps every centred tag and label centred through its tracks', () => {
    expect(sceneIds(SLUG).flatMap((id) => lostCentring(SLUG, id))).toEqual([]);
  });
});
