-- stop-repeating-yourself's dark render replaced the light video uploaded by hand (d8CqyKoBFto, set to private on
-- 2026-11-30). Uploaded with `emaki publish youtube --force-new`, which posts straight to YouTube, not through the
-- desk, so its post is recorded here; the catalog view takes the latest post, so both sites link the dark one.
INSERT INTO posts (slug, channel, content_sha, status, url, external_id, detail, at)
  SELECT 'stop-repeating-yourself', 'youtube', 'manual', 'posted', 'https://www.youtube.com/watch?v=EXRy3E66fi4', 'EXRy3E66fi4',
         'dark render; replaced d8CqyKoBFto (now private)', '2026-11-30T11:35:54Z'
  WHERE NOT EXISTS (SELECT 1 FROM posts WHERE slug = 'stop-repeating-yourself' AND channel = 'youtube' AND external_id = 'EXRy3E66fi4');
