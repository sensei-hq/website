import { describe, expect, it } from 'vitest';
import { lostCentring, sceneIds } from './review-centring.js';

// short-one-interface-many-models, film review 2026-12-28 (short-one-interface-many-models#2).
const SLUG = 'short-one-interface-many-models';

describe(SLUG, () => {
  it('keeps every centred tag and label centred through its tracks', () => {
    expect(sceneIds(SLUG).flatMap((id) => lostCentring(SLUG, id))).toEqual([]);
  });
});
