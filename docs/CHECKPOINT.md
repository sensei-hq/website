# Checkpoint: catalog live; 16 dark videos built, waiting on the stager token

## Slice
Publish desk (docs/plan/publish-desk.md on feat/publish-desk): D1 catalog, /admin/catalog with Publish to
YouTube, both sites read /api/catalog. Owner-agreed 2026-11-28.

## Done
- Live on main (ef5f37f, #18): #17 dark renders, #20 parity evidence, #21 poster overlays, #22 catalog,
  #23 narration for protected-by-default. Prod D1 has migration 0003 (catalog view + d8CqyKoBFto).
  Verified: sensei-hq.com/api/catalog 200 JSON, CORS *, `{}` (the only upload's article is scheduled
  12-07); /admin/catalog 302 → Access login.
- YouTube keys are `website` Pages secrets (owner). No GitHub contents token needed.
- Built locally (films/, gitignored), dark + VO, no frozen holds: 13 Shorts
  (films/campaign/shorts/<slug>/out/<slug>-vo.mp4) and 3 films (films/<slug>/out/<slug>-vo.mp4 + -vertical).
- Local tools: films/tools/short_build.py (+ test); build.py portrait check fixed (+ test).
- stage.py --dry-run works for forms-from-a-schema (title, description, tags, short, video sha).

## Remain
1. Stager Access service token → films/.env (STAGER_CLIENT_ID/SECRET) + STAGER_CLIENT_IDS on `website`.
   Owner decision pending. Then `python3 films/tools/stage.py <slug> --channels youtube` for the 16.
2. Owner reviews each in /admin/catalog and publishes.
3. Day-script descriptions link sensei-hq.com/articles/<slug> for .org articles (301s to .org; better direct).
4. Add D4 (dark renders) + the catalog decision to docs/plan/publish-desk.md.
5. Phase E (library READMEs → .org); Phase D; Sensei #539/#540/#541.

## Next command
python3 films/tools/stage.py forms-from-a-schema --channels youtube   (after the token exists)

## Open questions
- Stager service token: create via Cloudflare API, or owner makes it?
- Same tier prices for Sensei and Torii?

## Known broken
- motion-parity portrait frame flakes on CI (evidence now kept). qlty out of minutes.
