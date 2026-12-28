# Checkpoint — film consistency fixes (2026-12-28, branch fix/film-consistency)

**Slice:** fix what the 2026-12-28 film review found on screen. Fixes done; release steps remain.

## Done
- `/admin/films`: the review page (issues, preview / open in show, filters, 14 awaiting design).
- 132 of 133 issues fixed, 1 won't fix (mitigate-ai-quality-risks#3: a 2 px browser-rendering offset).
- Tests: film-frames.spec.ts (all 45 designed films whole at the edges), timing rule, a spec per film
  (sites/com/tests/film-<film>.spec.ts, packages/content/src/motion/review/). Unit, check, full e2e green.

## Remaining
1. Push the branch and open a PR to develop (not pushed yet).
2. Re-render the changed films (`emaki render`) and decide whether to re-upload already-posted videos.
3. The 14 placeholder Shorts (12 live by date, tomorrow's too): design them, then drop them from
   PENDING in film-frames.spec.ts.

## Next command
`git push -u origin fix/film-consistency` then open the PR.

## Open questions
- Re-post already-published videos after re-render, or fix forward only?
- Move the Dec 29/30 placeholder Shorts' publish dates until they are designed?

## Known broken
- 12 live articles (Dec 17–28) show placeholder figures; their film card cannot load (logo 'brand').
- Paused: site-split Phase C (sites/org home live, 3c1c0e1; next C2 /projects/<lib> pages).
