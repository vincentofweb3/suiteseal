# SuiteSeal demo: spec ("Before you import", opened like "3,346 packages")

GOAL: A judge ends the film knowing they can check, from the chain itself, that a Gno package's
tests pass. They have seen the live deployment on Onyx, the realm, the checker, a seal, the rule
that keeps confirmations honest, a real caught mistake and the scale. They know where to try it.

OUTPUT: HyperFrames, 1920 x 1080, 30 fps, H.264 MP4.

TIME: 152 s x 30 = 4,560 frames. Music-led, cuts on phrase changes (no narration; on-screen lines
carry the words). A voiceover by the author can be laid over the same timeline later.

FACTS (the only numbers on screen; source in brackets):
- scan of onyx-1 finished 2026-12-09 16:52 UTC: 3,958 packages, 1,940 pass, 95 fail, 1,892 no
  tests, 31 unresolved, 23,731 tests passed `[VERIFIED: scan-latest release latest.json,
  downloaded 2026-12-10]`; the first scan, 2026-12-07, covered 3,346
- avl/v0: 10 files, 5 test files, 44,720 bytes, hash 919bd77079e7…897a7473, 82 passed with gno
  v1.8.0 `[VERIFIED: local checker run on 2026-12-08]`
- seal #1: self-seal, 25 tests, block 1,695,224; seal #2: avl/v0, 82 tests, block 1,710,553;
  seal #3: nym-headcount001/headcount, claimed 82, chain copy passes 24, plan DISPUTE, withdrawn
  `[VERIFIED: realm json views and AUDIT.md]`
- registry: gno.land/r/nym-suiteseal001/suiteseal/v0 on Onyx; site suiteseal.vercel.app; repo
  github.com/vincentofweb3/suiteseal
- the scan re-runs daily `[VERIFIED: local file .github/workflows/scan.yml, cron "17 3 * * *"]`

LOOK:
- Three worlds, one palette, all taken from the product:
  - **the testnet wall**: ground #121214, the site's dark theme;
  - **the product**: the site in its light theme, ground #f6f5f1, real recordings;
  - **the terminal**: ground #0d1117, the site's own terminal colours.
- Ink: #17171b on light, #f2f1ec on dark. Status colours keep their meaning: pass #46c28b on
  dark and #11734b on light; fail #e2554a.
- Accent: seal red #b3261e (#e2554a on dark), rationed to one focus per shot. The fail count, the
  DISPUTE line, the mark.
- Type:
  - display Inter 700, 84 px, tracking -2%, line-height 1.05;
  - lines Inter 400, 44 px;
  - labels Inter 700, 30 px;
  - code and terminal JetBrains Mono 400 and 700 at 30 px, the wall at 10 px.
- Medium: real product UI and real terminal text. Product frames sit on their ground with a
  shadow of 0 24 px 60 px rgba(0,0,0,0.18) and an 18 px radius. No grain, no vignette, no glow.

OBJECTS:
- the wall: every real package path from the scan, coloured by its real result;
- a code editor pane with a realm file and one import line;
- the SuiteSeal site: hero, package page, seal pages, Confirm dialog;
- the terminal running `tool/suiteseal.py check`;
- gnoweb showing the realm's seal #2 on Onyx;
- the Adena "Transaction Submitted" window, the author's real screenshot;
- the realm code `IsConfirmed`;
- the README badge;
- the SuiteSeal mark, from the site's icon.

MOTION:
- Enter `power3.out` over 18 f. Move `power2.inOut` over 24 f. Camera push `power2.inOut` over
  36–60 f. Exit `power2.in` over 12 f.
- Titles appear by a left-to-right wipe (clip-path inset) over 14 f and then hold still.
  Terminal lines type at 2 f per character for commands, and print a line every 6 f for output.
- Staggers: 4 f between related items. One hero move per shot; secondary moves 60% of the
  distance, starting 4 f later.

SHOTS:
1. **wall** (0–14 s).
   - Every path, 10 px mono, fills the frame unlit (#2b2b31).
   - A sweep colours them by real result over 3.5 s while a counter climbs to 3,958 (1.4 s, lands
     at 4.9 s).
   - Line "3,958 packages live on Gno.land's testnet" at 1.0–5.5 s.
   - Then everything but the 95 failures dims to 22%. Line "95 fail their own tests, re-run from
     the chain" at 6–10 s.
   - Line "Would you know before you import one?" at 10.5–13.6 s.
   - Sound: a soft tick per sweep burst, then a low pulse.
   - Hand-off: the camera finds the green avl path.
2. **importline** (14–22 s).
   - A 50 f push into `gno.land/p/nt/avl/v0`; the path becomes the string in an editor line
     `import "gno.land/p/nt/avl/v0"` in a realm file.
   - Line "It's on chain. Does it pass its tests?"
   - Hand-off: the path lifts out of the editor.
3. **reveal** (22–30 s).
   - The path flies into the real SuiteSeal search box on the site hero screenshot and Inspect is
     pressed.
   - Title "SuiteSeal", then "Re-runs a package's tests from the chain, and seals the result".
4. **fetch** (30–50 s).
   - The real recording of `/pkg/gno.land/p/nt/avl/v0`: the files list, then a push to the hash.
   - **Re-check in my browser** shows the same hash.
   - Lines "The exact files the chain serves", "One fingerprint for all of them", "Your browser
     recomputes it: same hash".
5. **test** (50–64 s).
   - Terminal: the `check` command types, the output prints, a spinner runs for 1.5 s, then
     "✔ 82 passed".
   - Line "Then run its tests on that exact copy".
6. **seal** (64–90 s).
   - The plan line "✔ SEAL", then the Adena "Transaction Submitted" window.
   - gnoweb on Onyx shows seal #2 (a real recording), then the site's seal page with its history.
   - Lines "Sealed on Gno.land, for anyone to check", "Others re-run it, then confirm or
     dispute", "A confirmation must match the hash and the count".
7. **caught** (90–114 s), the payoff.
   - "Our own seal #3 claimed 82 tests"; the terminal prints "✔ 24 passed", then
     "⚠ DISPUTE seal #3 test count differs: 24 passed here, seal #3 claims 82".
   - Push to the seal page showing Withdrawn. Line "Caught on a second run. Withdrawn."
   - Sound: the riser into impact, once in the film.
8. **gate** (114–128 s).
   - The realm code `if !suiteseal.IsConfirmed("gno.land/p/nt/avl/v0", 1) { panic(...) }`, then
     the README badge and the JSON API line.
   - Line "Your realm can refuse code nobody verified".
9. **scale** (128–142 s).
   - Back to the wall, now with 1,940 pass · 95 fail · 23,731 tests landing over it, dated "scan of 2026-12-09". Line "Every package,
     re-tested from the chain, daily".
   - The claim "Know the code you import actually passes its tests".
10. **endcard** (142–152 s).
   - The mark is printed in with its seal ring drawn, then "SuiteSeal" wipes in.
   - "suiteseal.vercel.app", "github.com/vincentofweb3/suiteseal" and "Live on Onyx ·
     gno.land/r/nym-suiteseal001/suiteseal/v0" hold for 3 s.

BANNED:
- the defaults in the skill's spec;
- titles that fade and slide up;
- three cards in a row;
- invented UI;
- numbers not in FACTS;
- any claim that a confirmation exists (seals #1 and #2 have 0 confirmations);
- the logo docked in a corner;
- a dark void with small UI floating in it.

QA: frames at 2, 5, 9, 12, 17, 26, 40, 46, 58, 70, 80, 98, 106, 120, 135, 148 s. Each shows its
shot's line readable (≥ 28 px), real UI or real output, nothing clipped, and the accent used once.
