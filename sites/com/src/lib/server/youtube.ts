// Publishing to YouTube from the site's worker (docs/plan/publish-desk.md, D2): the staged video goes from the
// private bucket straight to YouTube's resumable upload, then its captions and thumbnail. Same metadata as the
// GitHub poster (scripts/post.py). The keys are worker secrets (YT_CLIENT_ID, YT_CLIENT_SECRET, YT_REFRESH_TOKEN).
import type { MediaStore, PostingStore } from '@senseihq/emaki-posting';

export interface YtCreds { clientId: string; clientSecret: string; refreshToken: string }
export interface YtUpload {
  title: string; description?: string; tags?: string[]; short?: boolean;
  video: { body: ReadableStream | ArrayBuffer; size: number };
  captions?: ArrayBuffer; thumbnail?: ArrayBuffer;
}

const API = 'https://www.googleapis.com/upload/youtube/v3';

async function ok(r: Response, what: string): Promise<Response> {
  if (r.ok) return r;
  let why = `${r.status}`;
  try {
    const j = (await r.json()) as { error?: { message?: string } | string; error_description?: string };
    why = typeof j.error === 'string' ? `${j.error}${j.error_description ? `: ${j.error_description}` : ''}` : (j.error?.message ?? why);
  } catch { /* not JSON: the status says it */ }
  throw new Error(`YouTube ${what}: ${why}`);
}

const boundary = () => 'b' + crypto.randomUUID().replace(/-/g, '');
function multipart(b: string, parts: { type: string; body: string | ArrayBuffer }[]): Blob {
  return new Blob([...parts.flatMap((p) => [`--${b}\r\nContent-Type: ${p.type}\r\n\r\n`, p.body, '\r\n']), `--${b}--\r\n`]);
}

/** A stream with a known length, so the upload is sent with Content-Length (Workers' FixedLengthStream). */
function sized(body: ReadableStream | ArrayBuffer, size: number): ReadableStream | ArrayBuffer {
  const FLS = (globalThis as { FixedLengthStream?: new (n: number) => TransformStream }).FixedLengthStream;
  if (body instanceof ArrayBuffer || !FLS) return body;
  const t = new FLS(size);
  void body.pipeTo(t.writable);
  return t.readable;
}

export async function uploadToYouTube(c: YtCreds, u: YtUpload, fetchFn: typeof fetch = fetch): Promise<{ id: string; url: string }> {
  const tok = await ok(await fetchFn('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: c.clientId, client_secret: c.clientSecret, refresh_token: c.refreshToken, grant_type: 'refresh_token' }).toString(),
  }), 'sign-in');
  const auth = { authorization: `Bearer ${((await tok.json()) as { access_token: string }).access_token}` };

  const meta = {
    snippet: { title: u.title.slice(0, 100), description: (u.description ?? '').slice(0, 5000), tags: (u.tags ?? []).slice(0, 30), categoryId: '28' },
    status: { privacyStatus: 'public', selfDeclaredMadeForKids: false },
  };
  const init = await ok(await fetchFn(`${API}/videos?uploadType=resumable&part=snippet,status`, {
    method: 'POST',
    headers: { ...auth, 'content-type': 'application/json; charset=UTF-8', 'x-upload-content-type': 'video/mp4', 'x-upload-content-length': String(u.video.size) },
    body: JSON.stringify(meta),
  }), 'upload');
  const session = init.headers.get('location');
  if (!session) throw new Error('YouTube upload: no upload session was opened');
  const sent = await ok(await fetchFn(session, {
    method: 'PUT',
    headers: { ...auth, 'content-type': 'video/mp4', 'content-length': String(u.video.size) },
    body: sized(u.video.body, u.video.size),
    // A streamed request body needs this in fetch implementations that follow the spec (Node); Workers ignore it.
    ...(u.video.body instanceof ArrayBuffer ? {} : { duplex: 'half' }),
  } as RequestInit), 'upload');
  const id = ((await sent.json()) as { id: string }).id;

  if (u.captions) {
    const b = boundary();
    await ok(await fetchFn(`${API}/captions?part=snippet`, {
      method: 'POST', headers: { ...auth, 'content-type': `multipart/related; boundary=${b}` },
      body: multipart(b, [{ type: 'application/json; charset=UTF-8', body: JSON.stringify({ snippet: { videoId: id, language: 'en', name: 'English' } }) }, { type: 'application/octet-stream', body: u.captions }]),
    }), 'captions');
  }
  if (u.thumbnail) {
    const b = boundary();
    await ok(await fetchFn(`${API}/thumbnails/set?videoId=${id}`, {
      method: 'POST', headers: { ...auth, 'content-type': `multipart/related; boundary=${b}` },
      body: multipart(b, [{ type: 'image/jpeg', body: u.thumbnail }]),
    }), 'thumbnail');
  }
  return { id, url: u.short ? `https://www.youtube.com/shorts/${id}` : `https://www.youtube.com/watch?v=${id}` };
}

const bytesOf = async (body: ReadableStream | ArrayBuffer) => (body instanceof ArrayBuffer ? body : new Response(body).arrayBuffer());

/**
 * Publishes an article's staged YouTube video: the admin's click approves exactly the staged content and uploads it.
 * The post is recorded either way (posted with its link, or failed with the reason); the catalog reads the posted one.
 */
export async function publishStaged(o: {
  store: PostingStore; media: MediaStore; creds: YtCreds; actor: string; slug: string; fetchFn?: typeof fetch;
}): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  const { store, media, slug, actor } = o;
  const st = await store.readAll();
  const staged = st.staged.find((s) => s.slug === slug && s.channel === 'youtube');
  if (!staged) return { ok: false, error: `No YouTube video is staged for ${slug}` };
  if (st.posts.some((p) => p.slug === slug && p.channel === 'youtube' && p.status === 'posted')) return { ok: false, error: `${slug} is already on YouTube` };

  const refs = staged.post.media;
  const video = refs.find((m) => m.type.startsWith('video'));
  if (!video) return { ok: false, error: `The staged post for ${slug} has no video` };
  for (const m of refs) {
    const h = await media.head(m.key);
    if (!h) return { ok: false, error: `${m.key} is missing from the bucket; restage it` };
    if (h.sha256 !== m.sha256) return { ok: false, error: `${m.key} changed since it was staged; restage it` };
  }
  if (!(await store.approve(actor, slug, 'youtube', staged.content_sha))) return { ok: false, error: `${slug} was restaged; reload and check it again` };

  const record = (p: { status: 'posted' | 'failed'; url?: string; external_id?: string; detail?: string }) =>
    store.recordPost(actor, { slug, channel: 'youtube', content_sha: staged.content_sha, ...p });
  try {
    const file = (await media.get(video.key))!;
    const extra = async (suffix: string) => {
      const ref = refs.find((m) => m.key.endsWith(suffix));
      const f = ref && (await media.get(ref.key));
      return f ? bytesOf(f.body) : undefined;
    };
    const p = staged.post;
    const r = await uploadToYouTube(o.creds, {
      title: p.title ?? slug, description: p.description, tags: p.tags, short: p.short,
      video: { body: file.body, size: file.size }, captions: await extra('.srt'), thumbnail: await extra('-thumb.jpg'),
    }, o.fetchFn);
    await record({ status: 'posted', url: r.url, external_id: r.id });
    return { ok: true, url: r.url };
  } catch (e) {
    const detail = e instanceof Error ? e.message : String(e);
    await record({ status: 'failed', detail });
    return { ok: false, error: detail };
  }
}
