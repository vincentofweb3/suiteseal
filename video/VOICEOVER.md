# Voiceover script

Read by the author. The film is 2:28, and there are 258 words in 24 lines. Each line has a
window: start speaking at **Start** and finish before **Finish by**. A calm pace of about 2.5
words a second fits every window with room to breathe. The screen already shows its own words,
so the voice says the idea differently rather than reading the screen out.

## How to record

1. Use a quiet room and a phone's voice recorder, held about 20 cm from your mouth. Speak as if
   to one person across a table.
2. Record **one file per line**, named `vo-01.m4a` to `vo-24.m4a`. WAV or M4A both work. Leave
   half a second of silence before and after; it gets trimmed.
3. Do a second take of any line you stumble on. Name it `vo-07b.m4a` and so on; the best take
   gets used.
4. Put the files in `video/assets/voice/`, or send them over. They stay out of the public repo
   unless you say otherwise.

When the files arrive, each line is trimmed, levelled and placed at its **Start** time. The
music drops to about 15% under your voice, and the film is re-rendered and measured.

## Lines

| # | Start | Finish by | On screen | Say | Words |
|---|---|---|---|---|---|
| 01 | 0:00.5 | 0:05.0 | The wall of every package lights up; "3,958 packages live on Gno.land's testnet" | **Every package on Gno.land's testnet. Almost four thousand.** | 8 |
| 02 | 0:06.0 | 0:10.2 | Everything dims except the red failures; "95 fail their own tests" | **We re-ran their tests from the chain. Ninety-five fail.** | 9 |
| 03 | 0:10.5 | 0:13.8 | "Would you know before you import one?"; the camera dives toward avl | **So, before you import one… would you know?** | 8 |
| 04 | 0:14.6 | 0:21.6 | A realm file with the line import "gno.land/p/nt/avl/v0" | **Say your realm imports the AVL tree. Its tests are on chain. Has anyone run them?** | 16 |
| 05 | 0:22.4 | 0:29.6 | The path flies into the SuiteSeal search box; Inspect is clicked | **That's what SuiteSeal answers. Paste the package path and press Inspect.** | 11 |
| 06 | 0:30.6 | 0:36.8 | The avl package page: its files on chain | **It downloads the exact files the chain runs, tests included, never the author's repo.** | 14 |
| 07 | 0:37.0 | 0:39.6 | Push in on the source hash | **And hashes them into one fingerprint.** | 6 |
| 08 | 0:40.0 | 0:47.5 | "Re-check in my browser" ends in "got the same hash" | **Your own browser can recompute that hash, so you never have to trust our server.** | 15 |
| 09 | 0:48.6 | 0:54.0 | Terminal: the check command types, the spinner runs | **Then the checker runs gno test against those same bytes.** | 10 |
| 10 | 0:54.4 | 1:01.5 | "✔ 82 passed" | **Eighty-two tests pass. That's a result you can stand behind.** | 10 |
| 11 | 1:02.4 | 1:06.2 | The checker plans "✔ SEAL" | **So you seal it, on Gno.land.** | 6 |
| 12 | 1:06.6 | 1:12.6 | gnoweb on Onyx shows seal #2 | **The seal lives in our registry realm on the Onyx testnet, readable by anyone.** | 14 |
| 13 | 1:13.0 | 1:18.6 | The site's seal page with its history | **Other builders run the same check, then confirm the seal or dispute it.** | 13 |
| 14 | 1:19.0 | 1:27.6 | The Confirm dialog; 82 is typed into "Tests passed" | **And the realm rejects any confirmation whose hash or test count doesn't match exactly.** | 14 |
| 15 | 1:28.4 | 1:32.0 | Seal #3's page: "Tests passed 82" | **Does it work? Our own seal three claimed eighty-two.** | 9 |
| 16 | 1:32.4 | 1:37.4 | The terminal re-runs headcount from the chain | **So we ran the checker again, from the chain.** | 9 |
| 17 | 1:37.6 | 1:41.2 | "✔ 24 passed" and "⚠ DISPUTE seal #3" (bass hit at 1:37.5) | **Twenty-four pass. The checker says: dispute.** | 6 |
| 18 | 1:41.4 | 1:44.4 | Big 82 (struck through) and 24 | **Eighty-two claimed. Twenty-four real.** | 4 |
| 19 | 1:44.7 | 1:51.6 | Adena "Transaction Submitted", then "Withdrawn by its sealer" | **So I withdrew it, signed with Adena. A wrong seal doesn't survive a second run.** | 15 |
| 20 | 1:52.5 | 1:58.4 | Realm code calling suiteseal.IsConfirmed | **Inside your own realm, one call to IsConfirmed blocks code nobody has verified.** | 13 |
| 21 | 1:59.4 | 2:05.6 | The two README badges and the JSON API reply | **Everyone else gets a README badge, a JSON API and the open-source checker.** | 13 |
| 22 | 2:06.5 | 2:12.8 | The wall again: 1,940 pass, 95 fail, 23,731 tests | **And every day, SuiteSeal re-tests the entire testnet, straight from the chain.** | 12 |
| 23 | 2:13.4 | 2:19.6 | "Know the code you import actually passes its tests." | **Test results you can check, not just trust. That's SuiteSeal.** | 10 |
| 24 | 2:20.4 | 2:27.6 | End card: the mark, suiteseal.vercel.app, the GitHub repo | **Try it at suiteseal dot vercel dot app. Everything is open on GitHub.** | 13 |

## Pronunciation

- **Gno.land**: "G-no land", as the project says it.
- **AVL**: the letters, "A-V-L".
- **IsConfirmed**: "is confirmed".
- **suiteseal.vercel.app**: "suiteseal dot vercel dot app".

`voiceover.srt` holds the same lines as captions with these timings. Upload it with the video
(YouTube and most players accept SRT) so viewers with the sound off can follow.
