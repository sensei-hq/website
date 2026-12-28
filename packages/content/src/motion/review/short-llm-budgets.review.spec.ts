import { describe, expect, it } from 'vitest';
import { jsonScene, lostCentring, sceneIds } from './review-centring.js';

// short-llm-budgets, film review 2026-12-28 (#1, #2).
const SLUG = 'short-llm-budgets';
type Fade = { effect: string; target: string; t0: number; count?: number; stagger?: number; d?: number };

describe(SLUG, () => {
  it('keeps every centred tag and note centred through its tracks (#1, #2)', () => {
    expect(sceneIds(SLUG).flatMap((id) => lostCentring(SLUG, id))).toEqual([]);
  });

  it('skipped: the "Illustrative estimates" note comes in after the model chips, not with model A (#2)', () => {
    const tracks = jsonScene(SLUG, 'skipped').tracks as unknown as Fade[];
    const chips = tracks.find((t) => t.target === '.skipped-chip')!;
    const note = tracks.find((t) => t.target === '.skipped-note')!;
    const chipsIn = chips.t0 + ((chips.count ?? 1) - 1) * (chips.stagger ?? 0);
    expect(note.t0).toBeGreaterThanOrEqual(chipsIn);
  });
});
