# Review: SuiteSeal demo (148 s, 1920×1080, 30 fps)

## Checks

- `hyperframes check`: ok, after fixes. Remaining warnings are expected:
  - the wall scenes are large files;
  - videos are timed inside their scenes;
  - the camera's scaled wrappers extend past the frame;
  - the wall's colour sweep on 4 px text is below the stillness detector.
- Preview lint: 0 errors.
- 45 review frames rendered: 34 across the whole film, then 11 around the fixes.

## Found and fixed

1. The two Gno.land checks (the gate scene) overlapped: the code card shrank under the title.
   The shrink is removed.
2. The JSON API line ran off the right edge. It is now split over three lines.
3. "⚠ DISPUTE seal #3", the payoff line, was readable for only 1.1 s. The caught scene was
   retimed so it holds 3.8 s before 82 vs 24 lands.
4. Frame 0 was nearly blank. It now shows "3,958 packages live on Gno.land's testnet" over the
   wall, which is the thumbnail.
5. Stillness over 3 s in six places. Each now has a slow push, a highlight or a second wall
   sweep; the end card's call to action holds on purpose (`data-hold`).
6. The wall's rows rendered at twice their height (the newlines between rows were blank lines in a
   `pre` block), so the zoom missed `p/nt/avl/v0`. `white-space: pre` moved to each row; the
   zoom now lands on the highlighted path.
7. The first terminal's `$` prompt was clipped by a CSS rule meant for the command only.
8. The reveal's path floated over the site headline for 2 s. It now flies into the search box
   from the first frame.
9. The "claimed 82 tests" shot used a recording that scrolls to "Withdrawn by its sealer" and
   spoiled the payoff. It now uses a still of the same page before the scroll, cropped to the
   facts.
10. 82 vs 24 sat over a terminal still at 18% opacity. It recedes to 6% now.

## Honesty pass

- Every number on screen is in SPEC.md FACTS: scan of 2026-12-09, the avl run of 2026-12-08,
  seals #1–#3.
- The SEAL plan line is real output from the run of 2026-12-08, before seal #2 existed.
- The Adena window is the author's screenshot of the Withdraw transaction, and it is shown as that.
- The hero screenshot is cropped above the live stats row: the site's cached count (3,720) differs
  from the 2026-12-09 scan (3,958).
- No confirmation is claimed. Seals #1 and #2 show 0 confirmations.

## Sound

The music bed is retrieved from the HeyGen catalog `[VERIFIED: local file audio_meta.json]`, looped to 148 s and normalised to −16.2 LUFS
with a true peak of −1.2 dBFS. There are 42 bundled effects under the Pixabay licence `[VERIFIED: local file assets/sfx/CREDITS.md]`, each on a visible
action. The levels were measured, not heard. Listen in the preview before rendering.

## Delivered render

`renders/suiteseal-demo-v1.mp4`, kept out of git: 148.0 s, 1920×1080 at 30 fps, H.264 at about
9.2 Mbit/s, AAC 48 kHz stereo, 162.5 MB, rendered in 18 min. Measured on the file
`[VERIFIED: ffmpeg ebur128 and volumedetect on the render, 2026-12-10]`:

- integrated loudness −16.8 LUFS, loudness range 5.2 LU, true peak −1.0 dBFS;
- a stretch of bed alone averages −17.9 dB;
- the DISPUTE impact at 97.5 s peaks at −1.1 dB;
- the pops and clicks peak between −6 and −3 dB.

Frames sampled from the file at 14, 46, 97.8, 103, 131 and 146 s match the reviewed preview.

## Version 2: the author's voiceover (2026-12-11)

`renders/suiteseal-demo-v2-voice.mp4`, kept out of git: 148.0 s, 1080p30, 162.4 MB. The 24
recorded lines are placed as listed in `VOICEOVER.md`. Measured on the file `[VERIFIED: ffmpeg
ebur128 and volumedetect on the render, 2026-12-11]`:

- integrated loudness −13.3 LUFS, loudness range 3.1 LU, true peak −1.0 dBFS;
- voice passages average −15.7 to −17.1 dB;
- pauses where only the music plays average −22 to −29.5 dB, so the music sits about 16 dB under
  the voice while it speaks;
- every line was levelled to −16.0 LUFS before mixing, so no line is noticeably quieter than
  another.

The words were not machine-transcribed, because no speech model is installed. The captions use the
script's wording with the measured timings.
