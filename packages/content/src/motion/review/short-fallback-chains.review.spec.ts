import { describe, expect, it } from 'vitest';
import { lostCentring, sceneIds } from './review-centring.js';

// short-fallback-chains, film review 2026-12-28 (short-fallback-chains#1, #2).
const SLUG = 'short-fallback-chains';

describe(SLUG, () => {
  it('keeps every centred tag and label centred through its tracks', () => {
    expect(sceneIds(SLUG).flatMap((id) => lostCentring(SLUG, id))).toEqual([]);
  });
});
