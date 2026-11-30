# Checkpoint — video pipeline onto emaki-cli (2026-11-30)

**Slice:** done. The film pipeline and narration run on emaki-cli 0.13.0; the Python film tools are retired.

## Done
- emaki 0.11.0–0.13.0 published. Website #33 (pipeline on emaki) and #34 (narration via
  `bun run voice:sync` = `emaki voice-web --published`; sync_voice.py removed) merged into develop.
- Real narration sync: 17 films in sensei-hq-media; manifest includes short-roles-in-one-place.
- Cleanup: films/tools/retired deleted; takes.pre-emaki backups deleted after a byte-for-byte match with
  production/ (takes folders are symlinks to production/<film>/en/takes); merged branches pruned.

## Remaining
1. films/tools still holds campaign.py, carousel.py, gen_takes.py, uploader.py (the dev voice route runs
   gen_takes.py); launchd plist points at a missing post.py and is not loaded.
2. emaki follow-up (optional): name the missing libass (ffmpeg-full) when --captions cannot burn.
3. develop → main release not requested yet.

## Next command
`bun run voice:sync` after each publish date (narrates newly published films).

## Open questions
- Short end cards show `sensei-hq.com/articles/<slug>` on screen for library articles (301s to .org; works).

## Known broken
- None. The 16 staged videos await owner review at /admin/catalog/<slug>.
