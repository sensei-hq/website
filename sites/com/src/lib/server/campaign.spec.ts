import { describe, expect, it } from 'vitest';
import { join } from 'node:path';
import { existsSync } from 'node:fs';
import { repoRoot } from './repo.js';
import { hasRender, isShort, shortFilm, takeFile, takesStatus } from './campaign.js';

// The pipeline runs on emaki-cli (docs/posting.md): a campaign day's Short is the motion film short-<slug>, and its
// takes and outputs live in production/<film>/en/ (gitignored), where emaki voice, fit, render, build and stage read.
describe('campaign server helpers', () => {
  it('a day\'s Short is the film short-<slug>', () => {
    expect(shortFilm('schema-as-code')).toBe('short-schema-as-code');
    expect(isShort('schema-as-code')).toBe(true);
    expect(isShort('no-such-short')).toBe(false);
    expect(isShort('../etc')).toBe(false);
  });

  it('takes are read from production/<film>/en/takes', () => {
    expect(takeFile('short-schema-as-code', '3')).toBe(join(repoRoot(), 'production', 'short-schema-as-code', 'en', 'takes', 'take-03.wav'));
    expect(takeFile('sensei-relay', '12')).toBe(join(repoRoot(), 'production', 'sensei-relay', 'en', 'takes', 'take-12.wav'));
  });

  // production/ is gitignored, so CI has no takes: this one needs a checkout that has them (as films.spec does).
  it.skipIf(!existsSync(join(repoRoot(), 'production', 'short-schema-as-code')))('counts the Short\'s beats and its takes', () => {
    const s = takesStatus('schema-as-code');
    expect(s.beats).toBeGreaterThan(0);
    expect(s.takes.length).toBe(s.beats);
  });

  it.skipIf(!existsSync(join(repoRoot(), 'production', 'short-schema-as-code', 'en', 'out')))('finds the Short emaki built', () => {
    expect(hasRender('schema-as-code')).toBe(true);
  });

  it('reports nothing for an unknown slug', () => {
    expect(takesStatus('no-such-short')).toEqual({ beats: 0, takes: [] });
    expect(hasRender('no-such-short')).toBe(false);
  });
});
