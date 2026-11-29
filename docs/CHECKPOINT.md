# Checkpoint — video pipeline onto emaki-cli (2026-11-29)

**Slice:** website branch chore/retire-sync-voice: narration moves from scripts/sync_voice.py to emaki 0.13.

## Done
- emaki 0.11.0–0.13.0 published; website on 0.13.0. Website #33 (pipeline on emaki) merged into develop.
- Python film tools retired to films/tools/retired/ (local); dev /campaign routes read production/<film>/en and
  stage with `emaki stage`. Old takes folders are symlinks to production/ (originals kept as takes.pre-emaki).
- Narration: `bun run voice:sync` = `emaki voice-web --published`. Real sync done: 17 films to sensei-hq-media
  (takes return 200 audio/mpeg); manifest gains short-roles-in-one-place. scripts/sync_voice.py + test removed.
- Unit (130), check (0 errors), test:scripts green.

## Remaining
1. Push chore/retire-sync-voice, open PR to develop, merge on green.
2. emaki follow-up (optional): name the missing libass (ffmpeg-full) when --captions cannot burn.
3. films/tools still holds campaign.py, carousel.py, gen_takes.py, uploader.py (dev voice route uses gen_takes.py).

## Next command
`git push -u origin chore/retire-sync-voice && gh pr create --base develop`

## Open questions
- Short end cards show `sensei-hq.com/articles/<slug>` on screen for library articles (301s to .org; works).
- stash@{0} (no-op voice-web outputs) is superseded by the real sync; safe to drop when the owner agrees.

## Known broken
- None. The 16 staged videos await owner review at /admin/catalog/<slug>.
