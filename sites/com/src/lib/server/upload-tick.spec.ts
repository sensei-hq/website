import { describe, expect, it } from 'vitest';
import { memoryStore } from '@senseihq/emaki-posting';
import { authorizedTick, runTick } from './upload-tick';
import { DEFAULT_PACING } from './upload-schedule';

// The scheduler's tick: GitHub calls it every hour; it uploads at most one approved, due video when its slot has come.
const creds = { clientId: 'c', clientSecret: 's', refreshToken: 'r' };
const bytes = (s: string) => new TextEncoder().encode(s).buffer as ArrayBuffer;
const ARTICLES = [{ slug: 'old', date: '2026-11-20' }, { slug: 'mid', date: '2026-12-01' }];
// The memory store stamps posts with the real clock, so the tick's clock starts an hour after it.
const NOW = new Date(Date.now() + 3600_000);

function fakeYouTube() {
  const uploads: string[] = [];
  const fetchFn = (async (input: string | URL, init: RequestInit = {}) => {
    const url = String(input);
    if (url.startsWith('https://oauth2.googleapis.com/token')) return Response.json({ access_token: 'a' });
    if (url.includes('uploadType=resumable')) return new Response(null, { headers: { location: 'https://upload.example/s' } });
    if (url === 'https://upload.example/s') { uploads.push(String(init.method)); return Response.json({ id: `ID${uploads.length}` }); }
    return Response.json({});
  }) as typeof fetch;
  return { uploads, fetchFn };
}

async function desk(paused = false) {
  const s = memoryStore();
  await s.setPaused('jerry', paused);
  for (const slug of ['old', 'mid']) {
    await s.media.put(`${slug}/v.mp4`, bytes(slug), { contentType: 'video/mp4', sha256: `${slug}-v` });
    const sha = await s.stage('mac', slug, 'youtube', { title: slug, media: [{ key: `${slug}/v.mp4`, sha256: `${slug}-v`, type: 'video/mp4' }] });
    await s.approve('jerry', slug, 'youtube', sha);
  }
  return s;
}

describe('authorizedTick', () => {
  it('needs the bearer secret, and refuses everything when no secret is set', () => {
    expect(authorizedTick('Bearer s3cret', 's3cret')).toBe(true);
    expect(authorizedTick('Bearer wrong!', 's3cret')).toBe(false);
    expect(authorizedTick('s3cret', 's3cret')).toBe(false);
    expect(authorizedTick(null, 's3cret')).toBe(false);
    expect(authorizedTick('Bearer ', '')).toBe(false);
    expect(authorizedTick('Bearer x', undefined)).toBe(false);
  });
});

describe('runTick', () => {
  const run = (s: Awaited<ReturnType<typeof desk>>, yt: ReturnType<typeof fakeYouTube>, now = NOW) =>
    runTick({ store: s, media: s.media, creds, articles: ARTICLES, today: '2026-12-28', now, pacing: DEFAULT_PACING, fetchFn: yt.fetchFn });

  it('uploads the oldest approved video, then waits out the gap before the next', async () => {
    const s = await desk();
    const yt = fakeYouTube();
    expect(await run(s, yt)).toMatchObject({ uploaded: 'old', url: 'https://www.youtube.com/watch?v=ID1' });
    const second = await run(s, yt, new Date(NOW.getTime() + 3600_000));
    expect(second).toMatchObject({ waiting: true });
    expect(yt.uploads).toHaveLength(1);
    expect(await run(s, yt, new Date(NOW.getTime() + 7 * 3600_000))).toMatchObject({ uploaded: 'mid' });
    expect(await run(s, yt, new Date(NOW.getTime() + 20 * 3600_000))).toMatchObject({ nothing: true });
  });

  it('uploads nothing while posting is paused', async () => {
    const s = await desk(true);
    const yt = fakeYouTube();
    expect(await run(s, yt)).toMatchObject({ paused: true });
    expect(yt.uploads).toEqual([]);
  });

  it('a video refused before upload (its file is gone) counts as a failed attempt, so it cannot block the queue', async () => {
    const s = await desk();
    await s.media.put('old/v.mp4', bytes('changed'), { contentType: 'video/mp4', sha256: 'other' });
    const yt = fakeYouTube();
    const at = (h: number) => new Date(NOW.getTime() + h * 3600_000);
    for (const h of [0, 7, 14]) expect(await run(s, yt, at(h)), `${h}`).toMatchObject({ failed: 'old' });
    expect(await run(s, yt, at(21))).toMatchObject({ uploaded: 'mid' });
    const fails = (await s.readAll()).posts.filter((p) => p.slug === 'old');
    expect(fails.map((p) => [p.status, p.detail])).toEqual(Array(3).fill(['failed', 'old/v.mp4 changed since it was staged; restage it']));
  });
});

