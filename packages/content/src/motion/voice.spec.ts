import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { voiceUrl, VOICE } from './voice.js';
import { film } from './films.js';

// Narration in production (owner, 2026-11-26): the takes are published to the public media bucket by
// `bun run voice:sync` (emaki voice-web --published), which writes voice-manifest.json; the player asks voiceUrl
// for each scene's take.
describe('production narration', () => {
  const [slug, takes] = Object.entries(VOICE)[0] ?? [];

  it('has published takes, one per scene of each film', () => {
    expect(Object.keys(VOICE).length).toBeGreaterThan(0);
    for (const [f, n] of Object.entries(VOICE)) expect(n, f).toBe(film(f)?.scenes.length);
  });

  it('serves a scene\'s take from the media domain of the site being viewed', () => {
    const first = film(slug!)!.scenes[0].id;
    expect(voiceUrl(slug!, first, 'sensei-hq.org')).toBe(`https://media.sensei-hq.org/voice/${slug}/take-01.mp3`);
    expect(voiceUrl(slug!, first, 'sensei-hq.com')).toBe(`https://media.sensei-hq.com/voice/${slug}/take-01.mp3`);
    // A preview deployment (pages.dev) or localhost uses the .com media domain.
    expect(voiceUrl(slug!, first, 'feat-x.website-5ki.pages.dev')).toBe(`https://media.sensei-hq.com/voice/${slug}/take-01.mp3`);
    const last = film(slug!)!.scenes[takes! - 1].id;
    expect(voiceUrl(slug!, last, 'sensei-hq.org')).toBe(`https://media.sensei-hq.org/voice/${slug}/take-${String(takes).padStart(2, '0')}.mp3`);
  });

  it('has no take for a film without published narration, or a scene it does not have', () => {
    expect(voiceUrl('no-such-film', 'hook', 'sensei-hq.org')).toBeNull();
    expect(voiceUrl(slug!, 'no-such-scene', 'sensei-hq.org')).toBeNull();
  });

  it('short-why-quality-matters-with-ai cues every scene take', () => {
    const f = 'short-why-quality-matters-with-ai';
    expect(VOICE[f], 'manifest lists the film').toBe(film(f)!.scenes.length);
    const timing = JSON.parse(readFileSync(new URL(`./films/${f}/timing.json`, import.meta.url), 'utf8'));
    for (const s of film(f)!.scenes) {
      expect(timing.scenes[s.id]?.voice, `${s.id} voice start`).toBe(0.6);
      expect(voiceUrl(f, s.id, 'sensei-hq.com'), `${s.id} take url`).toContain(`/voice/${f}/take-`);
    }
  });
});
