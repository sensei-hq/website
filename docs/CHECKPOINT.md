# Checkpoint: all 16 live articles' videos staged; owner reviews and publishes in /admin/catalog

## Slice
Publish desk (docs/plan/publish-desk.md on feat/publish-desk): D1 catalog, /admin/catalog with Publish to
YouTube, both sites read /api/catalog. Owner-agreed 2026-11-28.

## Done
- Live on main (300dde2, #25): catalog (#22), narration for protected-by-default (#23), checkpoint (#24).
- Stager Access service token `sensei-stager` (expires 2027-11-29): films/.env (STAGER_CLIENT_ID/SECRET),
  own non_identity policy on the "sensei-hq admin" Access app only, STAGER_CLIENT_IDS on `website`.
- Staged (prod D1 `staged`: 16 youtube rows, 16 slugs): 13 dark Shorts + 3 films (video, captions, thumb).
- films/tools/stage.py (local, gitignored, tests pass): links .org articles to sensei-hq.org; sends its own
  User-Agent (Cloudflare 1010 blocks urllib's) and Origin (SvelteKit CSRF blocks cross-site text/plain PUT).

## Remain
1. Owner reviews each in /admin/catalog ("Live, not on YouTube") and presses Publish.
2. Add D4 (dark renders) + the catalog decision to docs/plan/publish-desk.md.
3. Phase E (library READMEs → .org); Phase D; Sensei #539/#540/#541.

## Next command
open https://sensei-hq.com/admin/catalog

## Open questions
- Same tier prices for Sensei and Torii?

## Known broken
- motion-parity portrait frame flakes on CI (evidence kept). qlty out of minutes.
- Large uploads from the Mac sometimes drop (broken pipe / TLS); rerunning stage.py succeeds.
