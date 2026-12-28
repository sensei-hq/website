import { describe, expect, it } from 'vitest';
import { filmFile, jsonScene, lostCentring, sceneIds } from './review-centring.js';

// short-what-is-code-quality, film review 2026-12-28 (#2, and the trend's line order).
const SLUG = 'short-what-is-code-quality';
type Track = { effect: string; target: string; t0: number; t1?: number; count?: number; stagger?: number };
const tracksOf = (id: string) => jsonScene(SLUG, id).tracks as unknown as Track[];
const track = (id: string, target: string) => tracksOf(id).find((t) => t.target === target)!;

// Where the voice says each step, in scene seconds: the take (production/…/take-02.wav, silences measured with
// ffmpeg silencedetect) plus the 0.6 s voice lead of timing.json. 'find the place' 4.55, 'change it once' 5.6,
// 'and know nothing else broke' 6.65–8.2.
const SAYS = { find: 4.5, change: 5.6, broke: 6.6, done: 7.6 };

describe(SLUG, () => {
  it('keeps every centred tag centred through its tracks', () => {
    expect(sceneIds(SLUG).flatMap((id) => lostCentring(SLUG, id))).toEqual([]);
  });

  it('definition: each step card lands on its words, the verdict after the sentence (#2)', () => {
    const cards = track('definition', '.definition-card');
    const at = (i: number) => cards.t0 + i * (cards.stagger ?? 0);
    expect(at(0)).toBeGreaterThanOrEqual(SAYS.find);
    expect(at(1)).toBeGreaterThanOrEqual(SAYS.change);
    expect(at(2)).toBeGreaterThanOrEqual(SAYS.broke);
    // Each wire draws into the card it leads to, not before the card it leaves.
    expect(track('definition', '.definition-w1').t0).toBeGreaterThanOrEqual(at(0));
    expect(track('definition', '.definition-w2').t0).toBeGreaterThanOrEqual(at(1));
    expect(track('definition', '.definition-tag').t0).toBeGreaterThanOrEqual(SAYS.done);
    // The score's verdict note sounds with the tag.
    expect(filmFile(SLUG, 'score.js')).toContain(`P('bell', 'G5', T.definition + ${track('definition', '.definition-tag').t0}`);
  });

  it('trend: "eight percent and falling" is drawn before "four percent and climbing", as the voice says them', () => {
    const green = track('trend', '.trend-a'), red = track('trend', '.trend-b');
    expect(green.t1!).toBeLessThanOrEqual(red.t0);
    expect(track('trend', '.trend-la').t0).toBeLessThan(track('trend', '.trend-lb').t0);
  });
});
