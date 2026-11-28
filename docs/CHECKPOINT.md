# Checkpoint: catalog + YouTube publish from /admin (PR #22)

## Slice
Publish desk (docs/plan/publish-desk.md on feat/publish-desk), owner-agreed 2026-11-28: a D1 catalog of where each
article is posted, /admin/catalog with Publish, both sites read /api/catalog.

## Done
- #21 merged: article films with a cover show only the toolbar's play.
- #20 merged: a failing parity frame writes js/json/diff PNGs to test-results (CI keeps them). The 221 px
  "close at 42.54s" portrait failure is intermittent (#20's own run passed).
- YouTube keys set by owner as `website` Pages secrets. No GitHub contents token needed any more.
- PR #22 (feat/catalog): migration 0003 `catalog` view over posts (+ the hand-uploaded d8CqyKoBFto),
  /admin/catalog (all 41 articles, ✓ link / Review and publish / not staged), publish from the worker
  (sha check, approve, R2 → YouTube resumable, captions, thumbnail), public /api/catalog, article pages fetch it.
  Local: check, unit, scripts, build green; catalog e2e green on both sites.
- Local only (gitignored): films/tools/short_build.py (+ test): retime build copy, render dark, build with VO.

## Remain
1. CI on #22 → merge → release PR #18 (develop→main) → `bunx wrangler d1 migrations apply sensei-site --remote`.
2. Render dark + VO for the 16 live articles (13 Shorts via short_build.py, 3 films via render.py + build.py).
3. Stage them: needs a stager Access service token in films/.env (STAGER_CLIENT_ID/SECRET) and in
   STAGER_CLIENT_IDS on the site. Owner decision pending.
4. Add D4 (dark renders) and the catalog decision to docs/plan/publish-desk.md.
5. Phase E (library READMEs → .org); Phase D; Sensei #539/#540/#541.

## Next command
gh pr checks 22, then gh pr merge 22 --merge.

## Open questions
- Stager service token: create it (Cloudflare API) or owner makes it?
- Same tier prices for Sensei and Torii?

## Known broken
- motion-parity portrait frame flakes on CI (evidence now kept). qlty out of minutes.
- /admin's main plan is empty until pieces are scheduled; the catalog is the full list.
