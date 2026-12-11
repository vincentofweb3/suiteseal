# SuiteSeal demo video

A 2:28 film made with [HyperFrames](https://hyperframes.heygen.com), which renders HTML scenes to
video. Every product shot is real: browser recordings of https://suiteseal.vercel.app and gnoweb
on Onyx, the checker's real output, and the author's Adena screenshot. See [`SPEC.md`](SPEC.md)
for every number on screen and its source, and [`REVIEW.md`](REVIEW.md) for what was checked.

| File | Role |
|---|---|
| `index.html` | The root timeline: ten scenes, the music bed and the sound cues |
| `compositions/` | One scene per file; `wall.html` and `scale.html` are generated |
| `templates/`, `build_wall.py` | The generator for the two wall scenes, from `assets/data/wall.json` (the 2026-12-09 scan) |
| `assets/footage/`, `assets/stills/` | The browser recordings, the screenshots and the live badges |
| `VOICEOVER.md`, `voiceover.srt` | The author's narration script with timings, and the same lines as captions |

## Audio not in this repository

The music bed and the sound effects are licensed for use in the film but not for redistribution
as files, so they are ignored by git:

- **Music:** retrieved from the HeyGen music catalog with the query in `audio_request.json`, then
  looped to 148 s and normalised to −16 LUFS into `assets/bgm/bed.mp3`.
- **Effects:** `whoosh`, `whoosh-short`, `click`, `typing`, `pop`, `riser`, `impact-bass-1` and
  `key-press`, copied into `assets/sfx/` from the HyperFrames media-use skill's bundled library.
  They are Pixabay sounds under the Pixabay Content License `[VERIFIED: local file
  media-use/audio/assets/sfx/CREDITS.md]`.

- **Voice:** the author's 24 recorded lines, processed and placed as described in
  [`VOICEOVER.md`](VOICEOVER.md), into `assets/voice/voice.wav`. The music under them is
  `assets/bgm/bed-ducked.mp3`. Neither is committed.

## Rebuild and render

```bash
python3 build_wall.py
npx hyperframes preview
npx hyperframes render --quality delivery --video-frame-format png --output renders/suiteseal-demo.mp4
```
