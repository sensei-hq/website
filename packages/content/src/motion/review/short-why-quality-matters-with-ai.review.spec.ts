import { describe, expect, it } from 'vitest';
import { lostCentring, sceneIds } from './review-centring.js';

// short-why-quality-matters-with-ai, film review 2026-12-28 (the same centring rule as the other shorts).
const SLUG = 'short-why-quality-matters-with-ai';

describe(SLUG, () => {
  it('keeps every centred tag and label centred through its tracks', () => {
    expect(sceneIds(SLUG).flatMap((id) => lostCentring(SLUG, id))).toEqual([]);
  });
});
