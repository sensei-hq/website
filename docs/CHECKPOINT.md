# Checkpoint — film consistency fixes (2026-12-28, branch fix/film-consistency)

**Slice:** fix what the 2026-12-28 film review found on screen (arrows, alignment, gaps, clipping, order).

## Done
- `/admin/films`: the review (132 issues, 45 designed films, 14 awaiting design), preview / open in show (00dd9ca).
- Red tests: `sites/com/tests/film-frames.spec.ts` (no picture cut by the frame edge, 16 films fail) and the
  timing rule in `films.spec.ts` (6513ab5); admin page tests (b7dc7e3, green).
- Timing drift fixed: roles-in-one-place, scenes-as-data run each scene its animated length (405082a).

## Remaining
1. Portrait crops / edge clipping in 16 films until film-frames.spec.ts is green.
2. Non-clip issues (wires, alignment, order) per `sites/com/src/lib/film-review.json`; mark each `fixed`.
3. Re-render published videos whose films changed; then the 14 pending Shorts (12 already live by date).

## Next command
`cd sites/com && PORT=5173 bunx playwright test tests/film-frames.spec.ts`

## Open questions
- Re-render and re-post already-published videos after the fixes, or fix forward only?

## Known broken
- 12 live articles (Dec 17–28) show placeholder figures; their film card cannot load (logo 'brand').
- Paused: site-split Phase C (sites/org home live, 3c1c0e1; next C2 /projects/<lib> pages).
