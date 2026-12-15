# Help test SuiteSeal: a guide for builders

Thank you for helping. This guide takes you from zero to a real on-chain confirmation, one step at a
time. You need no prior Gno.land experience. Everything happens on the **Onyx testnet**, with free
test tokens that have no value.

## What SuiteSeal is, in one minute

When you import a package on Gno.land, you trust that its tests pass. SuiteSeal checks that
instead of trusting it:

1. It downloads the package's files **from the chain itself**, the exact bytes the VM runs.
2. It re-runs the package's tests on that copy and computes one fingerprint of the code, the
   *source hash*.
3. It records the result on Gno.land as a **seal**. Then other people repeat the check on their
   own machines and **confirm** the seal, or **dispute** it if they get a different result.

A seal made by one person is only a claim. It becomes evidence when someone else reproduces it.
**That is what we are asking you to do:** reproduce one seal on your own machine and record the
result on chain, whether it matches or not.

Live site: https://suiteseal.vercel.app · Source code: https://github.com/vincentofweb3/suiteseal

## Before you start

**Time.** About 30 minutes for everything, most of it one-time setup `[ASSUMPTION]`.

**What you need:**

| For | You need |
|---|---|
| The wallet and the website | A desktop browser that installs Chrome Web Store extensions, such as Chrome or Brave. Adena is published there `[VERIFIED: https://chromewebstore.google.com/detail/adena/oefglhbffgfkcpboeackfgdagmlnihnh]`; the author used it in Brave `[VERIFIED: screenshot from the author, 2026-12-08]`. |
| The main test (re-running tests) | A terminal on Linux or macOS, on Intel/AMD or ARM. On Windows, use WSL with Ubuntu. The installer supports exactly these four platforms `[VERIFIED: local file scripts/install-gno.sh]`. You also need `git`, `curl` and `python3`. The checker was run with Python 3.12 `[VERIFIED: local run on 2026-12-08]`. |
| Paying for transactions | About 1 test GNOT, free from the faucet (Part 3). |

### Ground rules

These keep the results honest. Please read them before you start.

- **Confirm only what your own run reproduced.** Never confirm because the website says the
  hashes match. The whole point is your independent run.
- **One person, one confirmation.** Don't confirm the same seal from several addresses you own.
- **A dispute is as useful as a confirmation.** If your result differs, dispute and say why.
- **Your seed phrase is yours alone.** Never type it into a website, a chat or a file, and never
  screenshot it. Nobody from SuiteSeal will ever ask for it.

---

## Part 1: Install the Adena wallet (about 5 minutes)

Adena is the browser wallet for Gno.land, like MetaMask is for Ethereum. SuiteSeal never needs it
for reading or browsing. It only signs what you record on chain.

1. Open the Chrome Web Store page:
   https://chromewebstore.google.com/detail/adena/oefglhbffgfkcpboeackfgdagmlnihnh. Check that the
   address bar ends with `oefglhbffgfkcpboeackfgdagmlnihnh`, the extension's id, so you get the
   real Adena and not a look-alike `[VERIFIED: the package downloaded from this id is Adena 1.23.1,
   2026-12-08]`. Adena's own site is https://adena.app.
2. Click **Add to Chrome** (or **Add to Brave**) and accept.
3. Pin it: click the puzzle-piece icon in the toolbar and pin **Adena**, so its blue "A" icon
   stays visible.
4. A **Welcome to Adena** tab opens with three choices: *Standard Wallets*, *Hardware Wallets*,
   *Advanced Setup* `[VERIFIED: screenshot from the author, 2026-12-08]`. Choose **Standard
   Wallets**, then the option to **create a new wallet** with a seed phrase.
5. Adena shows a **seed phrase**, a list of words. Write it on paper and keep it offline. Don't
   screenshot it.
6. Adena asks you to confirm some of the words, then to set a **password**. The password unlocks
   Adena on this computer; the seed phrase restores the wallet anywhere.

A brand-new wallet just for testing is the safest choice.

## Part 2: Switch Adena to the Onyx testnet (1 minute)

1. Click the blue **A** icon in the toolbar to open Adena.
2. Open the network menu, the globe icon in the top-right corner of Adena's window
   `[ASSUMPTION: from the author's screenshot of Adena 1.23.1]`, and choose **Gno.land Onyx
   testnet**. Adena lists it under the chain id `onyx-1`
   `[VERIFIED: https://docs.adena.app/integrations/detect-events/detect-a-network-change.md]`.
3. Copy your address with the copy icon next to the account name, for example *Account 1*.
   Gno.land addresses start with `g1` and are 40 characters long.

## Part 3: Get free test GNOT from the faucet (about 2 minutes)

1. Open https://faucet.gno.land. The Onyx faucet link, https://onyx.testnets.gno.land/faucet,
   leads to the same page `[VERIFIED: redirect checked on 2026-12-08]`.
2. Choose the **Onyx** network, paste your `g1…` address, solve the captcha and claim
   `[ASSUMPTION: the page's exact layout; other projects describe it as captcha-protected]`.
3. The author's claim gave 100 GNOT `[VERIFIED: the deployer account held 100,000,000ugnot
   before its first transaction]`. You need far less.
4. Check that the tokens arrived: Adena shows the balance, and so does SuiteSeal once you connect
   in Part 4.

**What things cost.** Each action on SuiteSeal pays at most 0.03 GNOT of gas, the site's default
gas fee `[VERIFIED: local file web/lib/config.ts]`. It also pays a storage deposit for the bytes
it writes. A seal wrote 7,016 bytes, a deposit of 0.70 GNOT `[VERIFIED: local file
attestations/deployment.json]`. A confirmation writes less `[ASSUMPTION: not measured yet]`. One
GNOT covers a confirmation with room to spare.

## Part 4: Connect your wallet to SuiteSeal (1 minute)

1. Open https://suiteseal.vercel.app. If the tab was already open before you installed Adena,
   **reload it**: Adena only joins pages loaded after it was installed.
2. Click **Connect wallet** at the top right.
3. A small Adena window opens; it may appear next to or behind your browser. Approve
   **SuiteSeal** there.
4. The button now shows your address. Click it to see your **balance** and the **network**,
   which should read `onyx-1`.

If something goes wrong, see [Troubleshooting](#troubleshooting) at the end. The dialog now says
what went wrong in plain words.

## Part 5: Look around first (about 5 minutes, no transactions)

Nothing here costs anything. It shows you what you will be confirming.

1. **Inspect a package.** On the home page, type `gno.land/p/nt/avl/v0` in the search box and press
   **Inspect**. You see its files as they exist on chain, its source hash and its seals.
2. **Check the hash yourself.** On that page, click **Re-check in my browser**. Your browser
   downloads the files straight from the chain and computes the source hash. It must equal the hash
   shown above it, so you don't have to trust the server.
3. **Testnet health.** Open *Testnet health*. Every package on Onyx was re-tested from the chain.
   Type in the filter box and click column headers to sort.
4. **Developers.** Open *Developers* and send a request in the **API playground**.

If anything is confusing, note it down. That feedback is valuable too.

---

## Part 6: The main test, reproducing a seal and confirming it (10 to 15 minutes)

So far, every seal in the registry was made by SuiteSeal's author. **Seal #2** says the package
`gno.land/p/nt/avl/v0`, one of the most imported packages on Gno.land, passes **82 tests** with
gno v1.8.0. You will re-run those tests yourself and record whether you got the same result.

### 6a. Install the checker (one time)

In a terminal, using WSL's Ubuntu terminal on Windows:

```bash
git clone https://github.com/vincentofweb3/suiteseal
cd suiteseal
./scripts/install-gno.sh
```

`install-gno.sh` downloads the gno v1.8.0 toolchain and its published checksums into the
project's own `tools/bin` folder, and verifies every file's sha256 before using it
`[VERIFIED: local file scripts/install-gno.sh]`. Nothing is installed system-wide. Deleting the
`suiteseal` folder removes everything.

### 6b. Run the check

```bash
python3 tool/suiteseal.py check --pkgpath gno.land/p/nt/avl/v0 --seal 2
```

This downloads the package from the chain, runs `gno test` on it, computes the source hash and
compares everything with seal #2. You should see something like this, from a run on 2026-12-08
`[VERIFIED: local run on 2026-12-08]`:

```text
  source         10 files from the chain · 5 test files · 44,720 bytes
  source hash    919bd77079e779002564bf62c524f86683994602c1f711c8ff01df4e897a7473
  toolchain      gno v1.8.0
  tests          ✔ 82 passed  in 3.4s
  registry       🔏 sealed · seal #2 · 0 confirmations · 0 disputes

  next step      ✔ CONFIRM seal #2  your source hash and test count match seal #2
```

Since 2026-12-15 seal #2 has one confirmation from an outside tester, so your `registry` line will
read `✅ confirmed · seal #2 · 1 confirmation · 0 disputes`. You can still add yours: each address gets one vote.
The time will differ on your machine; that's normal. The **test count**, the **source hash** and
the **next step** are what matter.

- If the next step is **CONFIRM seal #2**, continue with 6c.
- If it says **DISPUTE**, or the tests failed, go to 6d. A dispute is a real result.

### 6c. Record your confirmation

1. Open https://suiteseal.vercel.app/seal/2 with your wallet connected.
2. Click **Confirm**.
3. In **Tests passed**, type the number **your** checker printed. In **Toolchain**, keep or type
   what your checker printed (`gno v1.8.0`).
4. In **Note**, optionally describe your setup, for example `reproduced on macOS 14, Python 3.12`.
5. Tick **"I ran the checker on this exact source and it printed … passed tests."**
6. Click **Sign confirm**, then **Approve** in the Adena window. Adena waits until the
   transaction is in a block, which takes a few seconds.
7. When it lands, the site shows *"Confirm recorded"*, with the block number when Adena reports
   it. Seal #2's **History** lists your address. The seal turns **Confirmed** once it has a
   confirmation and no more disputes than confirmations `[VERIFIED: local file
   realm/suiteseal.gno]`.

The realm checks your numbers too. If your test count or hash differ from the seal, it refuses the
confirmation with *"your test count differs from the seal, dispute it instead"* or *"your source
hash differs from the seal, dispute it instead"* `[VERIFIED: local file realm/suiteseal.gno]`.

**Another way to sign.** The checker also prints an `in a browser` link. It opens the same call,
prefilled, on Gno.land's own web interface, where Adena signs it.

### 6d. If your result differs: dispute it

1. Open https://suiteseal.vercel.app/seal/2 and click **Dispute**.
2. In **Reason**, say what you got, for example: `78 passed with gno v1.8.0 on Ubuntu 24.04;
   TestTreeRemove failed`.
3. Sign and approve in Adena.

A well-explained dispute helps everyone who depends on that package.

### 6e. Optional: also check seal #1

Seal #1 is SuiteSeal's registry realm sealing its own 25 tests:

```bash
python3 tool/suiteseal.py check --pkgpath gno.land/r/nym-suiteseal001/suiteseal/v0 --seal 1
```

Expected: `5 files from the chain`, source hash `2c4f5ae4d17472f132035745e0767152e8e548461ad272cef6863ca80dfe93ee`,
`✔ 25 passed`, next step `CONFIRM seal #1` `[VERIFIED: local run on 2026-12-08]`. If yours
matches, confirm at https://suiteseal.vercel.app/seal/1 the same way.

---

## Part 7: Optional, seal or request a package

- **Seal a package you know**, your own hackathon realm or one you depend on:
  1. Run `python3 tool/suiteseal.py check --pkgpath <its path>`.
  2. If the next step is **SEAL**, open its page on SuiteSeal and click **Seal this source**.
  3. The dialog fills in the count the latest testnet scan found and warns if you type something
     else. **Enter the number your own checker printed**, tick the box and sign.
- **Request verification** for a package you depend on but nobody has verified. Use **Request
  verification** on its page. It shows up under *Waiting for verification* on the home page.

## Part 8: Tell us how it went

Please send:

- your `g1…` address, so we can find your transaction;
- which parts you completed, and the block number from the *"… recorded"* message if it showed
  one;
- what was confusing, slow or broken, with screenshots. **Never screenshot your seed phrase.**

Where: open an issue at https://github.com/vincentofweb3/suiteseal/issues/new, or message the
author directly. With your permission, we'll list your address as an independent verifier in the
project's audit log, `AUDIT.md`.

---

## Troubleshooting

| What you see | What it means | What to do |
|---|---|---|
| The Connect wallet dialog says **Not detected** | Adena hasn't joined this page | Reload the page. Then open `chrome://extensions` (or `brave://extensions`), open **Adena**, then **Details**, and set **Site access** to **On all sites**. |
| You click Connect and nothing seems to happen | Adena's window opened behind the browser, or Adena is locked | Look for a small Adena window. Click the **A** icon in the toolbar and unlock Adena. |
| *"Adena has no account yet…"* | The wallet setup isn't finished | Open Adena and finish creating the wallet (Part 1). |
| *"Another Adena window is still open…"* | An earlier request is waiting | Finish or close that Adena window, then try again. |
| *"Adena did not answer…"* | Adena is locked or asleep | Click the **A** icon, unlock it, try again. |
| Balance shows **0.00 GNOT** | No test tokens yet, or the wrong network | Claim from the faucet (Part 3) and make sure Adena is on **Onyx**. |
| *"Adena is on gnoland-1…"* | Adena is on another network | It switches to `onyx-1` when you sign, or switch it yourself (Part 2). |
| *"your test count differs from the seal, dispute it instead"* | The number you typed isn't the seal's | Re-run the checker. If your number really differs, **Dispute** with your result. |
| *"your source hash differs from the seal, dispute it instead"* | The code on chain isn't what was sealed | **Dispute**, quoting the hash your checker printed. |
| *"you cannot confirm or dispute your own seal"* | You're connected with the address that made the seal | Seals are confirmed by other people. Use a different, genuinely independent person. |
| *"you already confirmed or disputed this seal"* | Your vote is already on chain | Nothing to do. Thank you! |
| `install-gno.sh` says *unsupported platform* | You're on native Windows | Use WSL with Ubuntu, then run it again inside WSL. |
| The checker shows **✘** failed tests | Your run didn't pass | That's a result: **Dispute** and list the failing tests. |

## Privacy

SuiteSeal reads only public chain data. Your address, your confirmation and your note become
public on the Onyx testnet, like any transaction. The website remembers only that you connected
your wallet, in your own browser's local storage under `suiteseal.wallet`
`[VERIFIED: local file web/components/Providers.tsx]`. It adds no analytics or trackers
`[VERIFIED: local file web/package.json, whose only dependencies are next, react and react-dom]`.
The host, Vercel, keeps its own request logs `[ASSUMPTION]`.
