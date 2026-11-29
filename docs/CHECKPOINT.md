# Checkpoint — video pipeline onto emaki-cli (2026-11-29)

**Slice:** website PR #33 (branch feat/emaki-cli): the film pipeline moves from films/tools/*.py to emaki-cli.

## Done
- emaki 0.11.0 published; website on it. `storyUrl` by `app`: sensei/practice → .com, libraries → .org (tested).
- sensei-relay rebuilt with emaki: 55.8 s, 48 kHz, description links .com/articles/sensei-relay.
- `emaki stage --dry-run` = stage.py for films (same text; media filenames differ). The 4 staged films' post.json
  carried to `<film>/post.en.json` (tested: links on the right site).
- Campaign day scripts (local, gitignored): library article links rewritten to .org (stage.py's rule, applied once;
  backup in the session scratchpad). stage.py and emaki now read the same text.
- Short via emaki (short-schema-as-code, dark, portrait): 43.8 s vs 43.9 s, frames identical to the Python Short.
- `emaki voice-web` (bucket target, upload no-op) leaves voice-manifest.json and timing.json byte-identical.
- emaki PR #33 (sensei-hq/emaki, `layout.shortFilm`): green, unmerged. Without it emaki stages a day's Short from
  the story's wide film; the site's Shorts are `short-<slug>`. Verified with the branch CLI: Short posts = stage.py.

## Remaining
1. Owner OK → merge emaki #33, `bun run bump 0.12.0 --yes` (release was blocked by the permission check).
2. Website: emaki-cli 0.12.0, `layout.shortFilm: "short-{slug}"` (test first), emaki-layout spec for it.
3. Retire films/tools/{render,build,stage,short_build,fit,publish}.py + scripts/sync_voice.py (move, not delete:
   films/tools is gitignored); docs/posting.md → emaki commands. Merge website #33 after CI.
4. emaki follow-up: name the missing libass (ffmpeg-full) when --captions cannot burn. Captions burn-in is optional
   (owner, 2026-11-29): the .srt goes up separately.

## Next command
`gh pr merge 33 -R sensei-hq/emaki --merge && (cd ../../emaki && git checkout main && git pull && bun run bump 0.12.0 --yes)`

## Open questions
- Short end cards show `sensei-hq.com/articles/<slug>` on screen for library articles (301s to .org; works).

## Known broken
- None. The 16 staged videos await owner review at /admin/catalog/<slug>.
