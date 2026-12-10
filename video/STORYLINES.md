# SuiteSeal demo video: three storylines

These options were written before the 2026-12-09 scan, so they quote the first scan's numbers
(3,346 packages) `[VERIFIED: scan-latest release, run 47775994818]`. The film uses the 2026-12-09
numbers in [`SPEC.md`](SPEC.md).

Every frame is built from real material:

- the live site, recorded in a browser;
- the checker's real output;
- the realm's gnoweb pages on Onyx;
- the author's own Adena screenshots;
- the real scan numbers: 3,346 packages re-tested, 1,676 pass, 87 fail, 20,631 tests passed;
- the real seals: #1 self-seal with 25 tests; #2 `avl/v0` with 82 tests; #3 claimed 82 tests for
  a realm that passes 24, and was withdrawn.

**The one thing to remember:** *before you import a Gno package, you can know, from the chain
itself, that its tests pass, and so can anyone who checks your claim.*

What a judge needs to see, in every option:
1. the problem;
2. the live deployment on Onyx;
3. the Gno component, the registry realm and `IsConfirmed`;
4. the product working end to end: the checker, then a seal, then a confirmation through Adena;
5. proof at scale, from the testnet scan;
6. honesty about limits;
7. how to use it, with the badge and API;
8. the links.

---

## A. "Before you import" (recommended: one real package carries the whole story, so a stranger follows it and every judging point appears in order)

**Device:** a moment in a builder's day, plus one worked example. **Form:** an object-to-object
chain, where each shot ends on the thing that opens the next.

A builder is writing a realm and types `import "gno.land/p/nt/avl/v0"`. The question is whether
it really passes its tests, and nothing on chain says so. That import line becomes the SuiteSeal
search box. The one real package then travels through every step:
- its files come off the chain and its hash types out;
- `gno test` prints 82 passed;
- the seal lands on Onyx;
- the web page, badge and API show it;
- another realm gates on `IsConfirmed`.

The payoff is the system catching a real mistake. Seal #3 claimed 82 tests, the chain's copy
passes 24, the checker says **DISPUTE**, and the sealer withdraws it. It closes on the whole
testnet: 3,346 packages re-tested.

- **First two seconds:** a code editor fills the frame. The line
  `import "gno.land/p/nt/avl/v0"` types in, and the cursor stops on it. A large line lands: *Does
  this pass its tests?*
- **Beats:** hook (the import) → tension ("the tests are on chain, nobody runs them") → reveal
  (the line becomes the SuiteSeal search) → proof (fetch · hash · test · seal · confirm with
  Adena) → payoff (seal #3 caught: 82 claimed, 24 real) → scale (3,346 packages, 87 failing) →
  claim → end card (site, repo, realm path).
- **Look:** the product's own palette, warm off-white `#f6f5f1` and seal red `#b3261e`, with the
  dark terminal `#0d1117` as a second world and gnoweb as a third. Real UI at 1.6–2× in
  close-ups.
- **Sound:** a calm, steady electronic bed. Soft ticks on each completed step and a low hit on
  "DISPUTE". Your own voiceover is optional; on-screen lines carry it without one.
- **Length:** 2:30–2:50.

## B. "3,346 packages, one night" (the bold one)

**Device:** a number lands. **Form:** an endless zoom.

It opens on a wall of all 3,346 real package paths on the testnet, set as type, turning green
and red as the scan's real results arrive. The 87 failures glow. The camera dives into one
failing path, into its real test output, then out to a passing package. From there the same zoom
carries the viewer into its hash, its seal on chain and its confirmation. It is a data-first film
that shows the problem's size before the product.

- **First two seconds:** the frame is entirely tiny package paths, unlit. A sweep lights them
  green, and red where they fail. The counter climbs to *3,346*.
- **Beats:** hook (the wall lights up) → tension (87 red: "the tests were there; nobody ran
  them") → dive (one failure's real output) → reveal (SuiteSeal, the scanner that did this) →
  proof (zoom into avl: fetch, hash, 82 passed, seal, confirm) → payoff (seal #3 caught) → claim →
  end card.
- **Look:** typographic, with the paths in monospace on the dark ground of the health page. Green
  and red are the only colours until the product appears.
- **Sound:** a pulsing bed that builds with the counter, a click for each lit row in bursts, and
  silence before the dive.
- **Length:** 2:15–2:30.

## C. "Caught"

**Device:** a before and after told as one incident. **Form:** split screen to one.

On the left, a sealer's screen: a seal recorded on chain claiming **82 tests**. On the right, a
second person's terminal re-running the same code from the chain: **24 passed**. The two panes
collide into the registry, where the checker plans **DISPUTE** and the seal is withdrawn. The film
then rewinds to explain *why* the mismatch was caught: fetch, hash, test, seal, confirm. It ends
on a realm refusing to import anything not independently confirmed.

- **First two seconds:** two panes, two numbers. *82* on the left and *24* on the right, the
  same package path above both, and a red line between them.
- **Beats:** hook (82 vs 24) → tension ("which one is true?") → collapse into the registry
  (DISPUTE, withdrawn) → rewind (how SuiteSeal knows) → proof (avl end to end, with Adena) → scale
  (3,346 re-tested) → claim → end card.
- **Look:** two worlds side by side, the light site and the dark terminal, merging into one.
  Seal red is reserved for the mismatch.
- **Sound:** tense, sparse percussion that resolves when the panes merge, then the calm bed of
  option A.
- **Length:** about 2:00–2:20.

---

**Assumptions** (say if any are wrong):
- 1920×1080 at 30 fps.
- 2:30–2:50 for A. No length limit is published where we could read it; most entries aim for 2
  to 3 minutes.
- Music and UI sound, with on-screen lines instead of narration. Your own voiceover can be added
  over the same timeline.
- Only free sources: no paid voice or avatar.
- No AI-generated footage: every product shot is the real product.
