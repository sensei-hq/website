import { describe, expect, it } from 'vitest';
import type { ApprovalRow, DeskState, PostRow, StagedRow } from '@senseihq/emaki-posting';
import { DEFAULT_PACING, gapHours, isQuotaFailure, nextPacificMidnight, nextUpload, readyToUpload, uploadPlan } from './upload-schedule';

// Scheduled uploads: one approved, due YouTube video at a time, spaced so a backlog never trips YouTube's daily quota.
const staged = (slug: string, sha = `${slug}-v1`): StagedRow =>
  ({ slug, channel: 'youtube', content_sha: sha, post: { title: slug, media: [] }, staged_by: 'mac', staged_at: '2026-12-01T00:00:00Z' }) as StagedRow;
const approved = (slug: string, sha = `${slug}-v1`): ApprovalRow =>
  ({ id: 1, slug, channel: 'youtube', content_sha: sha, approved_by: 'jerry', approved_at: '2026-12-01T00:00:00Z', revoked_at: null }) as ApprovalRow;
const post = (slug: string, at: string, status: 'posted' | 'failed' = 'posted', sha = `${slug}-v1`): PostRow =>
  ({ id: 1, slug, channel: 'youtube', content_sha: sha, status, at }) as PostRow;
const state = (o: Partial<DeskState>): DeskState => ({ staged: [], approvals: [], posts: [], paused: false, schedule: [], ...o }) as DeskState;
const ARTICLES = [
  { slug: 'old', date: '2026-11-20' },
  { slug: 'mid', date: '2026-12-01' },
  { slug: 'new', date: '2026-12-20' },
  { slug: 'later', date: '2027-01-11' },
];
const TODAY = '2026-12-28';
const NOW = new Date('2026-12-28T16:00:00Z');

describe('gapHours', () => {
  it('stays inside the bounds, is the same for the same video, and differs between videos', () => {
    const gaps = ['a', 'b', 'c', 'd', 'e', 'f'].map((s) => gapHours(s, DEFAULT_PACING));
    for (const g of gaps) expect(g >= 4 && g <= 6, `${g}`).toBe(true);
    expect(gapHours('a', DEFAULT_PACING)).toBe(gaps[0]);
    expect(new Set(gaps).size).toBeGreaterThan(1);
    expect(gapHours('a', { minHours: 5, maxHours: 5 })).toBe(5);
  });
});

describe('readyToUpload', () => {
  it('takes approved YouTube videos of live articles, oldest article first', () => {
    const st = state({
      staged: ['new', 'old', 'later', 'mid'].map((s) => staged(s)),
      approvals: ['new', 'old', 'later', 'mid'].map((s) => approved(s)),
    });
    expect(readyToUpload(st, ARTICLES, TODAY).map((s) => s.slug)).toEqual(['old', 'mid', 'new']);
  });

  it('skips what is not approved for exactly what is staged, revoked, or already posted', () => {
    const st = state({
      staged: [staged('old', 'v2'), staged('mid'), staged('new')],
      approvals: [approved('old', 'v1'), { ...approved('mid'), revoked_at: '2026-12-02T00:00:00Z' }, approved('new')],
      posts: [post('new', '2026-12-21T00:00:00Z')],
    });
    expect(readyToUpload(st, ARTICLES, TODAY)).toEqual([]);
  });

  it('re-uploads a restaged video whose new content is approved, though an older version is posted', () => {
    const st = state({ staged: [staged('old', 'v2')], approvals: [approved('old', 'v2')], posts: [post('old', '2026-12-03T00:00:00Z', 'posted', 'v1')] });
    expect(readyToUpload(st, ARTICLES, TODAY).map((s) => s.slug)).toEqual(['old']);
  });

  it('gives up on a video after three failed attempts, so one bad file cannot block the queue', () => {
    const fails = (n: number) => Array.from({ length: n }, (_, i) => post('old', `2026-12-2${i}T00:00:00Z`, 'failed'));
    const two = state({ staged: [staged('old'), staged('mid')], approvals: [approved('old'), approved('mid')], posts: fails(2) });
    expect(readyToUpload(two, ARTICLES, TODAY).map((s) => s.slug)).toEqual(['old', 'mid']);
    const three = { ...two, posts: fails(3) };
    expect(readyToUpload(three, ARTICLES, TODAY).map((s) => s.slug)).toEqual(['mid']);
  });

  it('only YouTube', () => {
    const st = state({ staged: [{ ...staged('old'), channel: 'x' }], approvals: [{ ...approved('old'), channel: 'x' }] });
    expect(readyToUpload(st, ARTICLES, TODAY)).toEqual([]);
  });
});

describe('nextUpload', () => {
  const ready = state({ staged: [staged('old'), staged('mid')], approvals: [approved('old'), approved('mid')] });

  it('nothing while posting is paused', () => {
    expect(nextUpload({ ...ready, paused: true }, ARTICLES, TODAY, NOW, DEFAULT_PACING)).toMatchObject({ reason: 'paused' });
  });

  it('nothing to do when nothing is approved and due', () => {
    expect(nextUpload(state({}), ARTICLES, TODAY, NOW, DEFAULT_PACING)).toMatchObject({ reason: 'none' });
  });

  it('the oldest goes at once when nothing was uploaded before', () => {
    expect(nextUpload(ready, ARTICLES, TODAY, NOW, DEFAULT_PACING)).toMatchObject({ reason: 'due', item: { slug: 'old' } });
  });

  it('waits out the gap after the last attempt, failed ones too, then goes', () => {
    const gap = gapHours('old', DEFAULT_PACING);
    const last = new Date(NOW.getTime() - (gap - 1) * 3600_000).toISOString();
    for (const status of ['posted', 'failed'] as const) {
      const st = { ...ready, posts: [post('other', last, status, 'x')] };
      const r = nextUpload(st, ARTICLES, TODAY, NOW, DEFAULT_PACING);
      expect(r.reason, status).toBe('waiting');
      expect('at' in r && r.at).toBe(new Date(NOW.getTime() + 3600_000).toISOString());
    }
    const earlier = new Date(NOW.getTime() - (gap + 0.01) * 3600_000).toISOString();
    expect(nextUpload({ ...ready, posts: [post('other', earlier, 'posted', 'x')] }, ARTICLES, TODAY, NOW, DEFAULT_PACING)).toMatchObject({ reason: 'due', item: { slug: 'old' } });
  });
});

describe("YouTube's daily quota", () => {
  // The quota resets at midnight Pacific. A quota refusal is no fault of the video: it does not count as a strike, and
  // nothing is tried again until the quota is back.
  const QUOTA = 'YouTube upload: The request cannot be completed because you have exceeded your quota. (quotaExceeded)';
  const quotaFail = (slug: string, at: string) => ({ ...post(slug, at, 'failed'), detail: QUOTA }) as PostRow;

  it('tells a quota refusal from other failures', () => {
    expect(isQuotaFailure(QUOTA)).toBe(true);
    expect(isQuotaFailure('YouTube upload: The user has exceeded the number of videos they may upload. (uploadLimitExceeded)')).toBe(true);
    expect(isQuotaFailure('YouTube upload: Media type not supported (invalidVideoFile)')).toBe(false);
    expect(isQuotaFailure(null)).toBe(false);
  });

  it('knows the next midnight Pacific, standard and daylight time', () => {
    expect(new Date(nextPacificMidnight(Date.parse('2026-12-28T16:00:00Z'))).toISOString()).toBe('2026-12-29T08:00:00.000Z');
    expect(new Date(nextPacificMidnight(Date.parse('2026-12-29T07:59:00Z'))).toISOString()).toBe('2026-12-29T08:00:00.000Z');
    expect(new Date(nextPacificMidnight(Date.parse('2026-12-29T08:00:00Z'))).toISOString()).toBe('2026-12-30T08:00:00.000Z');
    expect(new Date(nextPacificMidnight(Date.parse('2027-07-01T12:00:00Z'))).toISOString()).toBe('2027-07-02T07:00:00.000Z');
  });

  it('quota refusals are not strikes: a video refused three times for quota stays in the queue', () => {
    const st = state({ staged: [staged('old')], approvals: [approved('old')], posts: ['20', '21', '22'].map((d) => quotaFail('old', `2026-12-${d}T00:00:00Z`)) });
    expect(readyToUpload(st, ARTICLES, TODAY).map((s) => s.slug)).toEqual(['old']);
  });

  it('after a quota refusal, waits until just after the quota resets (or one gap, if that is later)', () => {
    const st = state({ staged: [staged('old')], approvals: [approved('old')], posts: [quotaFail('old', '2026-12-28T15:00:00Z')] });
    // Refused at 07:00 Pacific: the gap would allow 11:00–13:00 Pacific, but the quota is back only at midnight.
    const r = nextUpload(st, ARTICLES, TODAY, new Date('2026-12-28T22:00:00Z'), DEFAULT_PACING);
    expect(r).toMatchObject({ reason: 'waiting', at: '2026-12-29T08:05:00.000Z' });
    expect(nextUpload(st, ARTICLES, TODAY, new Date('2026-12-29T08:06:00Z'), DEFAULT_PACING)).toMatchObject({ reason: 'due', item: { slug: 'old' } });
    // Refused at 23:00 Pacific: the reset is an hour away, so the gap decides.
    const late = state({ ...st, posts: [quotaFail('old', '2026-12-29T07:00:00Z')] });
    const gap = gapHours('old', DEFAULT_PACING);
    expect(nextUpload(late, ARTICLES, TODAY, new Date('2026-12-29T07:30:00Z'), DEFAULT_PACING))
      .toMatchObject({ reason: 'waiting', at: new Date(Date.parse('2026-12-29T07:00:00Z') + gap * 3600_000).toISOString() });
  });

  it('the plan starts after the reset too', () => {
    const st = state({ staged: [staged('old'), staged('mid')], approvals: [approved('old'), approved('mid')], posts: [quotaFail('old', '2026-12-28T15:00:00Z')] });
    const plan = uploadPlan(st, ARTICLES, TODAY, new Date('2026-12-28T22:00:00Z'), DEFAULT_PACING);
    expect(plan[0]).toEqual({ slug: 'old', at: '2026-12-29T08:05:00.000Z' });
  });
});

describe('a dry run', () => {
  it('is not an upload: it starts no gap', () => {
    const st = state({ staged: [staged('old')], approvals: [approved('old')], posts: [{ ...post('x', NOW.toISOString(), 'posted', 'x'), status: 'dry-run' } as PostRow] });
    expect(nextUpload(st, ARTICLES, TODAY, NOW, DEFAULT_PACING)).toMatchObject({ reason: 'due' });
  });
});

describe('uploadPlan', () => {
  it('lays the backlog out one gap apart, starting now when the last upload is old enough', () => {
    const st = state({ staged: ['old', 'mid', 'new'].map((s) => staged(s)), approvals: ['old', 'mid', 'new'].map((s) => approved(s)) });
    const plan = uploadPlan(st, ARTICLES, TODAY, NOW, DEFAULT_PACING);
    expect(plan.map((p) => p.slug)).toEqual(['old', 'mid', 'new']);
    expect(plan[0].at).toBe(NOW.toISOString());
    const h = (a: string, b: string) => (Date.parse(b) - Date.parse(a)) / 3600_000;
    expect(h(plan[0].at, plan[1].at)).toBeCloseTo(gapHours('mid', DEFAULT_PACING), 6);
    expect(h(plan[1].at, plan[2].at)).toBeCloseTo(gapHours('new', DEFAULT_PACING), 6);
  });

  it('is empty while paused', () => {
    const st = state({ paused: true, staged: [staged('old')], approvals: [approved('old')] });
    expect(uploadPlan(st, ARTICLES, TODAY, NOW, DEFAULT_PACING)).toEqual([]);
  });
});
