# Checkpoint — scene geometry checks (2026-12-31)

**Slice:** emaki `add-scene-geometry-checks` + website share-scene port (#60); scheduled uploads live.

## Done
- Scheduled YouTube uploads: merged Dec 28–29 (PRs #49, #58, #59); Worker `sensei-upload-timer` deployed
  Dec 29 23:49Z, secret set Dec 30 00:08Z — hourly tick at :23.
- Emaki geometry checks 22/22 implemented and **pushed Dec 31**: PR sensei-hq/emaki#37 to `main`.
  Gates re-run green: check 1016 tests, coverage 100%, browser suite incl. render parity.
- Website `feat/share-scene-json` pushed Dec 31: draft PR #61 to `develop`. `emaki validate` and
  `--render` pass on the ported share scene; website check + unit green.

## Remaining
1. Owner review of emaki#37, merge, release minor (`bun run bump minor`).
2. Bump website emaki deps to the new minor, verify, then merge #61; migrate films one by one.
3. Archive the OpenSpec change in emaki after review.
4. From Dec 28, still open: re-render changed films and decide re-upload; design the 14 placeholder
   Shorts and drop them from PENDING in `film-frames.spec.ts`.

## Next command
Review https://github.com/sensei-hq/emaki/pull/37 — merge when happy.

## Open questions
- Shorts safe margin > 16 px? Website commits font files for text fit? (Text fit currently skipped.)

## Known broken
- PR #61 must not merge before the emaki minor release: published 0.14.0 cannot mount the ported scene.
- Carried over: 12 live articles (Dec 17–28) show placeholder figures; paused site-split Phase C.
