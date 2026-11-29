import { describe, it, expect } from 'vitest';
import { fileURLToPath } from 'node:url';
// @ts-expect-error: emaki-cli ships plain JS without types
import { project, validate } from '@senseihq/emaki-cli';

// The video pipeline runs on emaki-cli (docs/spec/layout.md in sensei-hq/emaki): emaki.config.json at the repo root
// names where this site keeps its films, articles and campaign, so `emaki` reads them where they are.
const ROOT = fileURLToPath(new URL('../../..', import.meta.url));

describe('emaki reads this site where it is', () => {
  it('finds every film and article through the layout', () => {
    const p = project(ROOT);
    expect(p.site.defaultLocale).toBe('en');
    expect(p.layout.film('sensei-relay')).toBe(`${ROOT}packages/content/src/motion/films/sensei-relay`);
    expect(p.layout.story('sensei-relay', 'en')).toBe(`${ROOT}packages/content/src/content/articles/sensei-relay.json`);
  });

  it('validates clean (problems only; notes allowed)', () => {
    const r = validate(project(ROOT));
    expect(r.lines.filter((l: string) => !l.includes('(info)'))).toEqual([]);
  });
});
