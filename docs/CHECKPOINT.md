# Checkpoint — video pipeline onto emaki-cli (2026-11-29)

**Slice:** website PR #33 (branch feat/emaki-cli): the film pipeline moves from films/tools/*.py to emaki-cli.

## Done
- emaki 0.11.0 + 0.12.0 published; website on 0.12.0. storyUrl by app (.com / .org); layout.shortFilm short-{slug}.
- Verified against Python: film (55.8 s, 48 kHz), Short (frames identical), stage posts (same text), voice-web
  (manifest + timing byte-identical). Staged films' post text in `<film>/post.en.json`.
- Retired to films/tools/retired/ (local): render, build, stage, short_build, fit, publish (+ tests).
  publish:youtube/instagram → `emaki publish`. Docs: posting.md "Making a piece on the Mac", motion README.
- Dev /campaign routes read production/<film>/en; "Stage for approval" runs `emaki stage`. Old takes folders are
  symlinks to production/ (originals kept as takes.pre-emaki), so gen_takes.py and sync_voice.py still work.

## Remaining
1. emaki `voice-web --published` (every published story's film, as sync_voice.py) → release → retire
   scripts/sync_voice.py. Until then sync_voice.py stays (docs say so).
2. Merge website #33 after CI.
3. emaki follow-up: name the missing libass (ffmpeg-full) when --captions cannot burn (optional burn-in).

## Next command
`gh pr checks 33 --watch && gh pr merge 33 --merge`

## Open questions
- Short end cards show `sensei-hq.com/articles/<slug>` on screen for library articles (301s to .org; works).

## Known broken
- None. The 16 staged videos await owner review at /admin/catalog/<slug>.
