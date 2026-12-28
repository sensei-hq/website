import { describe, expect, it } from 'vitest';
import { lostCentring, sceneIds } from './review-centring.js';

// short-local-and-cloud-models, film review 2026-12-28 (the same centring rule as the other shorts).
const SLUG = 'short-local-and-cloud-models';

describe(SLUG, () => {
  it('keeps every centred tag and label centred through its tracks', () => {
    expect(sceneIds(SLUG).flatMap((id) => lostCentring(SLUG, id))).toEqual([]);
  });
});
