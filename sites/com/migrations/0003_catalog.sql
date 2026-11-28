-- The catalog: where each article has been posted, one row per article and channel (its latest successful post).
-- A view over posts, so the desk's post log stays the one record. Read by /admin/catalog and the public /api/catalog,
-- which both sites' articles read for their "Watch on YouTube" link.
CREATE VIEW IF NOT EXISTS catalog AS
  SELECT p.slug, p.channel, p.url, p.external_id, p.at AS posted_at
  FROM posts p
  WHERE p.status = 'posted'
    AND p.id = (SELECT max(q.id) FROM posts q WHERE q.slug = p.slug AND q.channel = p.channel AND q.status = 'posted');

-- The one video on YouTube before the desk posted anything: uploaded by hand, public since 2026-11-15 09:01:36 UTC.
INSERT INTO posts (slug, channel, content_sha, status, url, external_id, detail, at)
  SELECT 'stop-repeating-yourself', 'youtube', 'manual', 'posted', 'https://www.youtube.com/watch?v=d8CqyKoBFto', 'd8CqyKoBFto',
         'uploaded by hand before the desk', '2026-11-15T09:01:36Z'
  WHERE NOT EXISTS (SELECT 1 FROM posts WHERE slug = 'stop-repeating-yourself' AND channel = 'youtube' AND status = 'posted');
