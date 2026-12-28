import { describe, expect, it } from 'vitest';
import { jsonScene, lostCentring, sceneIds } from './review-centring.js';

// short-circuit-breakers-for-llms, film review 2026-12-28 (#1–#4).
const SLUG = 'short-circuit-breakers-for-llms';

describe(SLUG, () => {
  it('keeps every centred tag and label centred through its tracks (#3, #4)', () => {
    expect(sceneIds(SLUG).flatMap((id) => lostCentring(SLUG, id))).toEqual([]);
  });

  // #1, #2: the switch's pivot dots stood alone on the board before the cards, wires and lever came in.
  for (const [id, cards] of [['breaker-opens', '.breaker-card'], ['closes-again', '.closes-card']] as const)
    it(`${id}: the switch's pivots come in with the switch, after the cards (#1, #2)`, () => {
      const s = jsonScene(SLUG, id);
      const svg = s.components.filter((c) => c.type === 'svg').map((c) => (c as { body?: string }).body ?? '').join('');
      const circles = [...svg.matchAll(/<circle\b[^>]*>/g)].map((m) => m[0]);
      expect(circles.length).toBeGreaterThan(0);
      const cardsIn = s.tracks.find((t) => t.target === cards) as unknown as { t0: number };
      for (const c of circles) {
        const cls = /class="([^"]+)"/.exec(c)?.[1];
        expect(cls, `${c} has no class a track could fade`).toBeTruthy();
        const tr = s.tracks.find((t) => t.target === '.' + cls!.split(/\s+/)[0]) as { t0: number } | undefined;
        expect(tr, `no track brings in ${c}`).toBeTruthy();
        expect(tr!.t0).toBeGreaterThan(cardsIn.t0);
      }
    });
});
