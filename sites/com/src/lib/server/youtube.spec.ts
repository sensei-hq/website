import { describe, it, expect } from 'vitest';
import { memoryStore } from '@senseihq/emaki-posting';
import { uploadToYouTube, publishStaged, publishScheduled, type YtCreds } from './youtube';

// Publishing from the site's worker: the staged video goes from the private bucket straight to YouTube.
const creds: YtCreds = { clientId: 'cid', clientSecret: 'csecret', refreshToken: 'rtok' };
type Call = { url: string; method: string; headers: Record<string, string>; body: unknown };

function fakeYouTube(o: { fail?: string } = {}) {
  const calls: Call[] = [];
  const fetchFn = (async (input: string | URL, init: RequestInit = {}) => {
    const url = String(input);
    const headers = Object.fromEntries(new Headers(init.headers).entries());
    calls.push({ url, method: init.method ?? 'GET', headers, body: init.body });
    if (url.startsWith('https://oauth2.googleapis.com/token')) return Response.json({ access_token: 'atok' });
    if (url.includes('/upload/youtube/v3/videos?uploadType=resumable')) {
      if (o.fail === 'init') return Response.json({ error: { message: 'quota exceeded' } }, { status: 403 });
      if (o.fail === 'quota') return Response.json({ error: { message: 'The request cannot be completed because you have exceeded your quota.', errors: [{ reason: 'quotaExceeded' }] } }, { status: 403 });
      return new Response(null, { headers: { location: 'https://upload.example/session-1' } });
    }
    if (url === 'https://upload.example/session-1') return Response.json({ id: 'NEWID' });
    if (o.fail === 'captions' && url.includes('/captions')) return Response.json({ error: { message: 'quota exceeded' } }, { status: 403 });
    if (url.includes('/captions') || url.includes('/thumbnails/set')) return Response.json({});
    return new Response('unexpected', { status: 500 });
  }) as typeof fetch;
  return { calls, fetchFn };
}

const bytes = (s: string) => new TextEncoder().encode(s).buffer as ArrayBuffer;

describe('uploadToYouTube', () => {
  it('trades the refresh token, opens a resumable upload with the metadata, and sends the video', async () => {
    const yt = fakeYouTube();
    const r = await uploadToYouTube(creds, { title: 'T'.repeat(120), description: 'D', tags: ['a', 'b'], short: true, video: { body: bytes('MP4'), size: 3 } }, yt.fetchFn);
    expect(r).toEqual({ id: 'NEWID', url: 'https://www.youtube.com/shorts/NEWID' });
    const [token, init, put] = yt.calls;
    expect(String(token.body)).toContain('grant_type=refresh_token');
    expect(String(token.body)).toContain('refresh_token=rtok');
    expect(init.headers.authorization).toBe('Bearer atok');
    expect(init.headers['x-upload-content-length']).toBe('3');
    const meta = JSON.parse(String(init.body));
    expect(meta.snippet).toEqual({ title: 'T'.repeat(100), description: 'D', tags: ['a', 'b'], categoryId: '28' });
    expect(meta.status).toEqual({ privacyStatus: 'public', selfDeclaredMadeForKids: false });
    expect(put).toMatchObject({ url: 'https://upload.example/session-1', method: 'PUT' });
    expect(put.headers['content-type']).toBe('video/mp4');
  });

  it('a wide film gets a watch link, and its captions and thumbnail follow the upload', async () => {
    const yt = fakeYouTube();
    const r = await uploadToYouTube(creds, { title: 'T', short: false, video: { body: bytes('MP4'), size: 3 }, captions: bytes('1\n00:00'), thumbnail: bytes('JPG') }, yt.fetchFn);
    expect(r.url).toBe('https://www.youtube.com/watch?v=NEWID');
    expect(yt.calls.map((c) => new URL(c.url).pathname)).toEqual([
      '/token', '/upload/youtube/v3/videos', '/session-1', '/upload/youtube/v3/captions', '/upload/youtube/v3/thumbnails/set',
    ]);
  });

  it('a video that uploaded stays uploaded when its captions or thumbnail are refused: a warning, not a failure', async () => {
    // Retrying a "failed" post would upload the same video twice; captions cost quota the video already spent.
    const r = await uploadToYouTube(creds, { title: 'T', video: { body: bytes('MP4'), size: 3 }, captions: bytes('1'), thumbnail: bytes('JPG') }, fakeYouTube({ fail: 'captions' }).fetchFn);
    expect(r).toEqual({ id: 'NEWID', url: 'https://www.youtube.com/watch?v=NEWID', warnings: ['YouTube captions: quota exceeded'] });
  });

  it("names YouTube's reason code with its message, so a quota refusal can be told apart", async () => {
    await expect(uploadToYouTube(creds, { title: 'T', video: { body: bytes('x'), size: 1 } }, fakeYouTube({ fail: 'quota' }).fetchFn))
      .rejects.toThrow('YouTube upload: The request cannot be completed because you have exceeded your quota. (quotaExceeded)');
  });

  it('says what YouTube refused', async () => {
    await expect(uploadToYouTube(creds, { title: 'T', video: { body: bytes('x'), size: 1 } }, fakeYouTube({ fail: 'init' }).fetchFn)).rejects.toThrow(/quota exceeded/);
  });
});

describe('publishStaged', () => {
  async function desk() {
    const s = memoryStore();
    await s.media.put('ready/short.mp4', bytes('MP4'), { contentType: 'video/mp4', sha256: 'v1' });
    await s.media.put('ready/short.srt', bytes('1'), { contentType: 'text/plain', sha256: 'c1' });
    await s.stage('mac', 'ready', 'youtube', {
      title: 'Ready', description: 'about', tags: ['x'], short: true,
      media: [{ key: 'ready/short.mp4', sha256: 'v1', type: 'video/mp4' }, { key: 'ready/short.srt', sha256: 'c1', type: 'text/plain' }],
    });
    return s;
  }

  it('uploads the staged video, approves exactly that content, and records the post with its link', async () => {
    const s = await desk();
    const yt = fakeYouTube();
    const r = await publishStaged({ store: s, media: s.media, creds, actor: 'jerry@example.com', slug: 'ready', fetchFn: yt.fetchFn });
    expect(r).toEqual({ ok: true, url: 'https://www.youtube.com/shorts/NEWID' });
    const st = await s.readAll();
    expect(st.approvals.map((a) => [a.slug, a.channel, a.approved_by])).toEqual([['ready', 'youtube', 'jerry@example.com']]);
    expect(st.posts.map((p) => [p.slug, p.status, p.url, p.external_id])).toEqual([['ready', 'posted', 'https://www.youtube.com/shorts/NEWID', 'NEWID']]);
    expect(yt.calls.some((c) => c.url.includes('/captions'))).toBe(true);
  });

  it('refuses an article with nothing staged, or one already posted', async () => {
    const s = await desk();
    const yt = fakeYouTube();
    expect(await publishStaged({ store: s, media: s.media, creds, actor: 'j', slug: 'nothing', fetchFn: yt.fetchFn })).toEqual({ ok: false, error: 'No YouTube video is staged for nothing' });
    await publishStaged({ store: s, media: s.media, creds, actor: 'j', slug: 'ready', fetchFn: yt.fetchFn });
    expect(await publishStaged({ store: s, media: s.media, creds, actor: 'j', slug: 'ready', fetchFn: yt.fetchFn })).toEqual({ ok: false, error: 'ready is already on YouTube' });
  });

  it('refuses when the stored video is not the one staged', async () => {
    const s = await desk();
    await s.media.put('ready/short.mp4', bytes('OTHER'), { contentType: 'video/mp4', sha256: 'v2' });
    const r = await publishStaged({ store: s, media: s.media, creds, actor: 'j', slug: 'ready', fetchFn: fakeYouTube().fetchFn });
    expect(r).toEqual({ ok: false, error: 'ready/short.mp4 changed since it was staged; restage it' });
  });

  it('records a failure with the reason, and nothing is marked posted', async () => {
    const s = await desk();
    const r = await publishStaged({ store: s, media: s.media, creds, actor: 'j', slug: 'ready', fetchFn: fakeYouTube({ fail: 'init' }).fetchFn });
    expect(r.ok).toBe(false);
    const st = await s.readAll();
    expect(st.posts.map((p) => [p.status, p.detail])).toEqual([['failed', expect.stringMatching(/quota exceeded/)]]);
  });

  it('records a post whose captions were refused as posted, with the warning, so it is not uploaded again', async () => {
    const s = await desk();
    const r = await publishStaged({ store: s, media: s.media, creds, actor: 'j', slug: 'ready', fetchFn: fakeYouTube({ fail: 'captions' }).fetchFn });
    expect(r).toEqual({ ok: true, url: 'https://www.youtube.com/shorts/NEWID' });
    const st = await s.readAll();
    expect(st.posts.map((p) => [p.status, p.detail])).toEqual([['posted', 'YouTube captions: quota exceeded']]);
  });

  it('uploads a restaged video again: the new content is not what is on YouTube', async () => {
    const s = await desk();
    await publishStaged({ store: s, media: s.media, creds, actor: 'j', slug: 'ready', fetchFn: fakeYouTube().fetchFn });
    await s.media.put('ready/short.mp4', bytes('MP4 v2'), { contentType: 'video/mp4', sha256: 'v2' });
    await s.stage('mac', 'ready', 'youtube', { title: 'Ready', short: true, media: [{ key: 'ready/short.mp4', sha256: 'v2', type: 'video/mp4' }] });
    const r = await publishStaged({ store: s, media: s.media, creds, actor: 'j', slug: 'ready', fetchFn: fakeYouTube().fetchFn });
    expect(r).toEqual({ ok: true, url: 'https://www.youtube.com/shorts/NEWID' });
    expect((await s.readAll()).posts.filter((p) => p.status === 'posted')).toHaveLength(2);
  });
});

describe('publishScheduled', () => {
  async function desk() {
    const s = memoryStore();
    await s.media.put('ready/short.mp4', bytes('MP4'), { contentType: 'video/mp4', sha256: 'v1' });
    const sha = await s.stage('mac', 'ready', 'youtube', { title: 'Ready', short: true, media: [{ key: 'ready/short.mp4', sha256: 'v1', type: 'video/mp4' }] });
    return { s, sha };
  }

  it('uploads only what the owner approved, and records the post as the scheduler without approving anything', async () => {
    const { s, sha } = await desk();
    await s.approve('jerry@example.com', 'ready', 'youtube', sha);
    const r = await publishScheduled({ store: s, media: s.media, creds, slug: 'ready', fetchFn: fakeYouTube().fetchFn });
    expect(r).toEqual({ ok: true, url: 'https://www.youtube.com/shorts/NEWID' });
    const st = await s.readAll();
    expect(st.approvals.map((a) => a.approved_by)).toEqual(['jerry@example.com']);
    expect(st.posts.map((p) => [p.slug, p.status])).toEqual([['ready', 'posted']]);
    expect((await s.recentAudit(1))[0]).toMatchObject({ actor: 'scheduler' });
  });

  it('refuses, and uploads nothing, when the staged content is not approved', async () => {
    const { s } = await desk();
    const yt = fakeYouTube();
    const r = await publishScheduled({ store: s, media: s.media, creds, slug: 'ready', fetchFn: yt.fetchFn });
    expect(r).toEqual({ ok: false, error: 'ready is not approved for what is staged' });
    expect(yt.calls).toEqual([]);
    expect((await s.readAll()).posts).toEqual([]);
  });
});
