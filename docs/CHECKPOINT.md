# Checkpoint: moving the video pipeline onto emaki-cli (emaki docs/spec/layout.md)

## Slice
Owner 2026-11-29: emaki gets a configurable layout + one language standard; this site adopts it and retires
films/tools/*.py and scripts/sync_voice.py. Decisions: production files → production/<slug>/en/; stay single-language.

## Done
- emaki 0.9.0 (`--mode dark|light`) and 0.10.0 (layout, `emaki layout`, single-language rules, voice-web bucket) published.
- emaki #32 (one story link for build+stage, per-site storyUrl by index field, 48 kHz audio): green, NOT merged.
- This branch (#33): emaki.config.json + site.json, emaki-cli 0.10.0 + playwright, production/ ignored, sensei-relay
  cover; test emaki-layout.spec.ts. Takes copied (not moved) to production/ for 44 films (films/ untouched).
- emaki render+build of sensei-relay matches Python (55.80 vs 55.82 s, −14.2 vs −14.3 LUFS, same end frame).
- Earlier today: review screen, dark fixes, 16 videos staged (production desk) — all live.

## Remain
1. Owner OK to release emaki 0.11.0 (merge #32, `bun run bump 0.11.0`), then here: emaki-cli 0.11.0 + storyUrl
   `{by: app, sensei|practice: .com, default: .org}`.
2. Compare `emaki stage <slug> --dry-run` with stage.py; switch stage + voice-web (bucket); then all films.
3. Retire films/tools/{render,build,stage,short_build,fit,publish}.py + scripts/sync_voice.py; docs/posting.md.
4. emaki follow-up: name missing libass (ffmpeg-full) when --captions cannot burn.

## Next command
gh pr merge 32 -R sensei-hq/emaki --merge && (cd ../../emaki && bun run bump 0.11.0 --yes)   # after the owner's OK

## Open questions
- Release emaki 0.11.0 now?   - Same tier prices for Sensei and Torii?

## Known broken
- Burned-in captions need ffmpeg with libass (ffmpeg-full); the linked ffmpeg 9.0.2 has none.
