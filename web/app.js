import * as core from "./core.js";

const config = loadConfig();
const view = document.getElementById("view");
const statsEl = document.getElementById("stats");
const searchForm = document.getElementById("search");
const searchInput = document.getElementById("search-input");
const connectButton = document.getElementById("connect");
const dialog = document.getElementById("action-dialog");
const toasts = document.getElementById("toasts");

const session = { wallet: null, renderToken: 0 };

function loadConfig() {
  const base = { ...window.SUITESEAL_CONFIG };
  const local = ["localhost", "127.0.0.1", ""].includes(location.hostname);
  if (local) {
    const params = new URLSearchParams(location.search);
    for (const key of ["rpc", "chainId", "registry", "gnoweb", "network"]) {
      if (params.get(key)) base[key] = params.get(key);
    }
  }
  base.gnoweb = base.gnoweb || core.webBaseFor(base.rpc);
  return base;
}

function h(tag, props, ...children) {
  const element = document.createElement(tag);
  for (const [key, value] of Object.entries(props || {})) {
    if (value === null || value === undefined || value === false) continue;
    if (key === "class") element.className = value;
    else if (key === "text") element.textContent = value;
    else if (key.startsWith("on") && typeof value === "function") element.addEventListener(key.slice(2), value);
    else element.setAttribute(key, value === true ? "" : String(value));
  }
  for (const child of children.flat(Infinity)) {
    if (child === null || child === undefined || child === false) continue;
    element.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return element;
}

function externalLink(href, text, className = "") {
  if (!href) return h("span", { class: className }, text);
  return h("a", { href, target: "_blank", rel: "noopener", class: className }, text);
}

function badge(status) {
  const meta = core.statusOf(status);
  return h("span", { class: `badge badge-${meta.tone}`, title: meta.blurb }, h("span", { class: "badge-dot" }), meta.label);
}

function copyButton(text, label = "Copy") {
  const button = h("button", { class: "btn btn-ghost btn-sm", type: "button" }, label);
  button.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(text);
      button.textContent = "Copied";
      setTimeout(() => (button.textContent = label), 1400);
    } catch {
      toast("Copy failed. Select the text instead.", "warn");
    }
  });
  return button;
}

function codeBlock(text, title) {
  return h(
    "div",
    { class: "card code-card" },
    h("div", { class: "cli-head" }, h("span", {}, title), copyButton(text)),
    h("pre", {}, h("code", {}, text)),
  );
}

function toast(message, tone = "info", link) {
  const item = h(
    "div",
    { class: `toast toast-${tone}`, role: "status" },
    h("span", {}, message),
    link ? externalLink(link.href, link.text, "toast-link") : null,
  );
  toasts.append(item);
  setTimeout(() => item.classList.add("toast-out"), 6500);
  setTimeout(() => item.remove(), 7000);
}

function loadingCard(message) {
  return h("div", { class: "card loading" }, h("span", { class: "spinner", "aria-hidden": "true" }), h("span", {}, message));
}

function noticeCard(title, body, tone = "info", actions = []) {
  return h("div", { class: `card notice notice-${tone}` }, h("h3", {}, title), h("p", {}, body), actions.length ? h("div", { class: "row gap" }, actions) : null);
}

function isRegistryMissing(error) {
  return /package not found/i.test(String(error?.message || error));
}

function setupChrome() {
  document.getElementById("net-name").textContent = config.network || config.chainId;
  document.getElementById("net-pill").title = `${config.chainId} · ${config.rpc}`;
  const realmHref = core.gnowebLink(config, config.registry);
  for (const id of ["realm-link", "footer-realm"]) {
    const link = document.getElementById(id);
    if (realmHref) link.href = realmHref;
    else link.hidden = true;
  }
  if (config.repo) {
    const repo = document.getElementById("footer-repo");
    repo.href = config.repo;
    repo.hidden = false;
  }
  document.getElementById("footer-net").textContent = `${config.chainId} · ${config.registry}`;

  const examples = document.getElementById("examples");
  examples.append(h("span", { class: "chips-label" }, "Try"));
  for (const example of [...(config.examples || []), config.registry]) {
    examples.append(h("a", { class: "chip", href: `#/pkg/${example}` }, example.replace(/^gno\.land\//, "")));
  }

  document.querySelector("#gate-snippet code").textContent = [
    `import suiteseal "${config.registry}"`,
    "",
    "func init() {",
    '\tif !suiteseal.IsConfirmed("gno.land/p/nt/avl/v0", 1) {',
    '\t\tpanic("avl is not independently verified")',
    "\t}",
    "}",
  ].join("\n");

  for (const button of document.querySelectorAll("[data-copy-target]")) {
    button.addEventListener("click", async () => {
      const target = document.getElementById(button.dataset.copyTarget);
      try {
        await navigator.clipboard.writeText(target.textContent);
        button.textContent = "Copied";
        setTimeout(() => (button.textContent = "Copy"), 1400);
      } catch {
        toast("Copy failed. Select the text instead.", "warn");
      }
    });
  }

  searchForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const pkgPath = normalizeInput(searchInput.value);
    if (!core.isPkgPath(pkgPath)) {
      toast("Enter a package path like gno.land/p/nt/avl/v0", "warn");
      searchInput.focus();
      return;
    }
    location.hash = `#/pkg/${pkgPath}`;
  });

  connectButton.addEventListener("click", () => connectWallet(true));
}

function normalizeInput(text) {
  let value = String(text || "").trim();
  if (/^https?:\/\//i.test(value)) {
    try {
      const url = new URL(value);
      value = url.pathname.split(/[:$]/)[0];
    } catch {
      return value;
    }
  }
  value = value.replace(/^\/+/, "").replace(/\/+$/, "");
  if (/^[pr]\//.test(value)) value = `gno.land/${value}`;
  return value;
}

function renderStats(summary) {
  const tiles = [
    ["Packages sealed", summary?.packages],
    ["Seals", summary?.seals],
    ["Confirmations", summary?.confirmations],
    ["Open requests", summary?.open_requests],
  ];
  statsEl.replaceChildren(
    ...tiles.map(([label, value]) =>
      h("div", { class: "stat" }, h("span", { class: "stat-value" }, value === undefined || value === null ? "–" : String(value)), h("span", { class: "stat-label" }, label)),
    ),
  );
}

async function showExplore(token) {
  view.replaceChildren(loadingCard("Reading the registry from the chain…"));
  try {
    const [summary, requests] = await Promise.all([
      core.renderJSON(config.rpc, config.registry, "json"),
      core.renderJSON(config.rpc, config.registry, "json/requests"),
    ]);
    if (token !== session.renderToken) return;
    renderStats(summary);
    view.replaceChildren(
      h("div", { class: "grid explore" }, sealsCard(summary?.latest || []), h("div", { class: "stack" }, requestsCard(requests || []), verifiersCard(summary?.top_verifiers || []))),
    );
  } catch (error) {
    if (token !== session.renderToken) return;
    renderStats(null);
    if (isRegistryMissing(error)) {
      view.replaceChildren(
        noticeCard(
          `The registry is not deployed on ${config.network} yet`,
          `SuiteSeal looks for ${config.registry}. You can still inspect any deployed package: its files are fetched from the chain and its source hash is computed right here in your browser.`,
          "warn",
          [h("a", { class: "btn btn-seal", href: `#/pkg/${(config.examples || [])[0] || "gno.land/p/nt/avl/v0"}` }, "Inspect a package")],
        ),
      );
      return;
    }
    view.replaceChildren(noticeCard("Could not reach the chain", String(error.message || error), "bad", [h("button", { class: "btn btn-dark", type: "button", onclick: route }, "Try again")]));
  }
}

function sealsCard(seals) {
  const body = seals.length
    ? h(
        "div",
        { class: "table-wrap" },
        h(
          "table",
          { class: "table" },
          h("thead", {}, h("tr", {}, h("th", {}, "Package"), h("th", {}, "Status"), h("th", { class: "num" }, "Tests"), h("th", { class: "num" }, "Confirmations"), h("th", {}, "Sealed"))),
          h(
            "tbody",
            {},
            seals.map((seal) =>
              h(
                "tr",
                {},
                h("td", {}, h("a", { class: "mono", href: `#/pkg/${seal.pkg_path}` }, seal.pkg_path)),
                h("td", {}, badge(seal.status)),
                h("td", { class: "num" }, String(seal.test_count)),
                h("td", { class: "num" }, String((seal.confirmations || []).length)),
                h("td", { class: "muted" }, core.formatTime(seal.time)),
              ),
            ),
          ),
        ),
      )
    : h("p", { class: "empty" }, "No seals yet. Inspect a package, run the checker and be the first verifier.");
  return h("article", { class: "card" }, h("div", { class: "card-head" }, h("h3", {}, "Recently sealed"), externalLink(core.gnowebLink(config, config.registry, "seals"), "All seals ↗", "link-sm")), body);
}

function requestsCard(requests) {
  const list = requests.length
    ? h(
        "ul",
        { class: "list" },
        requests.slice(0, 8).map((request) =>
          h(
            "li",
            {},
            h("a", { class: "mono", href: `#/pkg/${request.pkg_path}` }, request.pkg_path),
            h("span", { class: "list-meta" }, `${core.plural(request.count, "request")}${request.note ? ` · ${request.note}` : ""}`),
          ),
        ),
      )
    : h("p", { class: "empty" }, "No open requests. Depend on something nobody has verified? Request it from its package page.");
  return h("article", { class: "card" }, h("div", { class: "card-head" }, h("h3", {}, "Waiting for verification")), list);
}

function verifiersCard(verifiers) {
  const list = verifiers.length
    ? h(
        "ol",
        { class: "list ranked" },
        verifiers.map((verifier) =>
          h(
            "li",
            {},
            h("span", { class: "mono", title: verifier.address }, core.shortAddress(verifier.address)),
            h("span", { class: "list-meta" }, [core.plural(verifier.seals, "seal"), core.plural(verifier.confirmations, "confirmation"), core.plural(verifier.disputes, "dispute")].join(" · ")),
          ),
        ),
      )
    : h("p", { class: "empty" }, "Nobody yet. Seal or confirm a package to appear here.");
  return h("article", { class: "card" }, h("div", { class: "card-head" }, h("h3", {}, "Top verifiers")), list);
}

async function showPackage(pkgPath, token) {
  searchInput.value = pkgPath;
  if (!core.isPkgPath(pkgPath)) {
    view.replaceChildren(noticeCard("That is not a package path", "Package paths look like gno.land/p/nt/avl/v0 or gno.land/r/name/realm.", "warn"));
    return;
  }
  const progress = h("span", {}, "Fetching the file list…");
  const sourceSlot = h("div", {}, loadingCard("Downloading the package from the chain…"));
  const registrySlot = h("div", {}, loadingCard("Reading the registry…"));
  const headStatus = h("div", { class: "pkg-status" });
  const sourceLink = core.gnowebLink(config, pkgPath);
  view.replaceChildren(
    h(
      "div",
      { class: "pkg-head" },
      h(
        "div",
        {},
        h("p", { class: "eyebrow" }, pkgPath.split("/")[1] === "r" ? "Realm" : "Package"),
        h("h2", { class: "mono pkg-title" }, pkgPath),
        h("div", { class: "row gap small" }, externalLink(sourceLink ? `${sourceLink}${pkgPath.split("/")[1] === "r" ? "$source" : ""}` : null, "Browse the source on gnoweb ↗", "link-sm"), externalLink(core.gnowebLink(config, config.registry, `pkg/${pkgPath}`), "Registry page ↗", "link-sm")),
      ),
      headStatus,
    ),
    h("p", { class: "muted small progress" }, progress),
    h("div", { class: "grid pkg" }, sourceSlot, registrySlot),
    verifyCard(pkgPath),
  );

  const statePromise = core
    .renderJSON(config.rpc, config.registry, `json/pkg/${pkgPath}`)
    .then((state) => ({ state }))
    .catch((error) => ({ error }));

  let files;
  let digest;
  try {
    files = await core.fetchPackage(config.rpc, pkgPath, (done, total) => {
      progress.textContent = total ? `Fetched ${done} of ${total} files from ${new URL(config.rpc).host}` : "";
    });
    digest = await core.sourceHash(files);
  } catch (error) {
    if (token !== session.renderToken) return;
    const missing = /package not found|is not available/i.test(String(error?.message || error));
    sourceSlot.replaceChildren(
      noticeCard(missing ? "Not deployed on this network" : "Could not download the package", missing ? `${pkgPath} does not exist on ${config.network}.` : String(error.message || error), missing ? "warn" : "bad"),
    );
    progress.textContent = "";
  }
  if (token !== session.renderToken) return;
  if (files) {
    progress.textContent = `Fetched ${files.size} files from ${new URL(config.rpc).host} and hashed them in your browser.`;
    sourceSlot.replaceChildren(sourceCard(files, digest));
  }

  const { state, error } = await statePromise;
  if (token !== session.renderToken) return;
  if (error) {
    headStatus.replaceChildren(badge("unsealed"));
    registrySlot.replaceChildren(
      isRegistryMissing(error)
        ? noticeCard("Registry not deployed yet", `${config.registry} is not on ${config.network} yet, so no seals can be shown.`, "warn")
        : noticeCard("Could not read the registry", String(error.message || error), "bad", [h("button", { class: "btn btn-dark", type: "button", onclick: route }, "Try again")]),
    );
    return;
  }
  headStatus.replaceChildren(badge(state?.status || "unsealed"));
  registrySlot.replaceChildren(registryCard(pkgPath, state, digest, files));
}

function sourceCard(files, digest) {
  const names = Array.from(files.keys()).sort(core.compareNames);
  const total = names.reduce((sum, name) => sum + files.get(name).length, 0);
  const tests = names.filter(core.isTestFile).length;
  return h(
    "article",
    { class: "card" },
    h("div", { class: "card-head" }, h("h3", {}, "On chain right now"), h("span", { class: "muted small" }, `${names.length} files · ${tests} test files · ${core.formatBytes(total)}`)),
    h(
      "div",
      { class: "hash-box" },
      h("span", { class: "hash-label" }, "Source hash, computed in your browser"),
      h("div", { class: "row gap" }, h("code", { class: "hash" }, digest), copyButton(digest)),
    ),
    tests === 0 ? h("p", { class: "callout callout-warn" }, "This package has no test files on chain, so it cannot be sealed.") : null,
    h(
      "ul",
      { class: "files" },
      names.map((name) =>
        h(
          "li",
          {},
          h("span", { class: "mono" }, name),
          core.isTestFile(name) ? h("span", { class: "tag" }, "test") : null,
          h("span", { class: "muted small file-size" }, core.formatBytes(files.get(name).length)),
        ),
      ),
    ),
  );
}

function registryCard(pkgPath, state, digest, files) {
  const seals = (state?.seals || []).slice().reverse();
  const request = state?.request;
  const children = [h("div", { class: "card-head" }, h("h3", {}, "Registry"), h("span", { class: "muted small" }, core.statusOf(state?.status).blurb))];
  if (request) {
    children.push(h("p", { class: "callout callout-info" }, `Requested by ${core.plural(request.count, "person", "people")}${request.note ? `: “${request.note}”` : "."}`));
  }
  if (!seals.length) {
    children.push(h("p", { class: "empty" }, "Nobody has sealed this package yet."));
  }
  for (const seal of seals) children.push(sealBlock(pkgPath, seal, digest));

  const actions = [];
  if (state?.status !== "confirmed") {
    actions.push(h("button", { class: "btn btn-ghost", type: "button", onclick: () => openRequest(pkgPath) }, "Request verification"));
  }
  const canSeal = digest && files && Array.from(files.keys()).some(core.isTestFile) && !seals.some((seal) => !seal.withdrawn && seal.source_hash === digest);
  if (canSeal) {
    actions.push(h("button", { class: "btn btn-seal", type: "button", onclick: () => openSeal(pkgPath, digest, files.size) }, "Seal this source"));
  }
  if (actions.length) children.push(h("div", { class: "row gap actions" }, actions));
  return h("article", { class: "card" }, children);
}

function sealBlock(pkgPath, seal, digest) {
  const matches = digest ? seal.source_hash === digest : null;
  const votes = [];
  for (const vote of seal.confirmations || []) {
    votes.push(h("li", { class: "vote vote-good" }, h("span", { class: "mono", title: vote.voter }, core.shortAddress(vote.voter)), h("span", { class: "muted" }, `confirmed with ${vote.toolchain} · block ${vote.height}`), vote.note ? h("span", { class: "vote-note" }, vote.note) : null));
  }
  for (const vote of seal.disputes || []) {
    votes.push(h("li", { class: "vote vote-warn" }, h("span", { class: "mono", title: vote.voter }, core.shortAddress(vote.voter)), h("span", { class: "muted" }, `disputed · block ${vote.height}`), h("span", { class: "vote-note" }, vote.note)));
  }
  const active = !seal.withdrawn;
  return h(
    "section",
    { class: `seal ${active ? "" : "seal-withdrawn"}` },
    h(
      "div",
      { class: "seal-head" },
      h("a", { class: "seal-id", href: core.gnowebLink(config, config.registry, `seal/${seal.id}`) || "#", target: "_blank", rel: "noopener" }, `Seal #${seal.id}`),
      badge(seal.status),
      matches === null ? null : h("span", { class: `match ${matches ? "match-good" : "match-bad"}` }, matches ? "✓ matches the chain" : "✗ does not match the chain"),
    ),
    h(
      "dl",
      { class: "facts" },
      fact("Tests passed", String(seal.test_count)),
      fact("Files", String(seal.file_count)),
      fact("Toolchain", seal.toolchain),
      fact("Sealed by", h("span", { class: "mono", title: seal.sealer }, core.shortAddress(seal.sealer))),
      fact("Block", String(seal.height)),
      fact("Time", core.formatTime(seal.time)),
    ),
    seal.note ? h("p", { class: "seal-note" }, seal.note) : null,
    h("details", { class: "seal-hash" }, h("summary", {}, `Source hash ${core.shortHash(seal.source_hash)}`), h("code", { class: "hash" }, seal.source_hash)),
    votes.length ? h("ul", { class: "votes" }, votes) : h("p", { class: "muted small" }, "No confirmations yet. A second verifier makes this seal count."),
    active
      ? h(
          "div",
          { class: "row gap actions" },
          matches === false ? null : h("button", { class: "btn btn-dark btn-sm", type: "button", onclick: () => openConfirm(pkgPath, seal, digest) }, "Confirm"),
          h("button", { class: matches === false ? "btn btn-dark btn-sm" : "btn btn-ghost btn-sm", type: "button", onclick: () => openDispute(pkgPath, seal) }, "Dispute"),
        )
      : null,
  );
}

function fact(label, value) {
  return h("div", {}, h("dt", {}, label), h("dd", {}, value));
}

function verifyCard(pkgPath) {
  const lines = [];
  if (config.repo) lines.push(`git clone ${config.repo} suiteseal && cd suiteseal`);
  lines.push("./scripts/install-gno.sh", core.checkCommand(pkgPath));
  return h(
    "section",
    { class: "section tight" },
    h("div", { class: "section-head" }, h("h3", {}, "Verify it yourself"), h("p", { class: "muted" }, "Your browser can hash the source, but only gno can run the tests. The checker re-runs them against the chain's copy and prints a link that fills in your seal, confirmation or dispute.")),
    codeBlock(lines.join("\n"), "terminal"),
  );
}

function field(label, input, hint) {
  return h("label", { class: "field" }, h("span", { class: "field-label" }, label), input, hint ? h("span", { class: "field-hint" }, hint) : null);
}

function openDialog(title, bodyNodes, func, buildArgs, submitLabel) {
  document.getElementById("action-title").textContent = title;
  const body = document.getElementById("action-body");
  const foot = document.getElementById("action-foot");
  const fallback = h("div", { class: "fallback" });
  const submit = h("button", { class: "btn btn-seal", type: "button" }, submitLabel);
  const showFallback = () => {
    const args = buildArgs();
    if (!args) return;
    const link = core.txLink(config, func, args);
    fallback.replaceChildren(
      h("p", { class: "muted small" }, "No Adena? Open the prefilled call on gnoweb, or run it with gnokey."),
      link ? h("a", { class: "btn btn-ghost btn-sm", href: link, target: "_blank", rel: "noopener" }, "Open on gnoweb ↗") : null,
      codeBlock(core.gnokeyCommand(config, func, args), "gnokey"),
    );
  };
  submit.addEventListener("click", async () => {
    const args = buildArgs();
    if (!args) return;
    submit.disabled = true;
    submit.textContent = "Waiting for Adena…";
    try {
      const done = await callRealm(func, args.map(([, value]) => value));
      if (done) {
        dialog.close();
        setTimeout(route, 2500);
      }
    } finally {
      submit.disabled = false;
      submit.textContent = submitLabel;
    }
  });
  const other = h("button", { class: "btn btn-ghost", type: "button", onclick: showFallback }, "Other ways to sign");
  body.replaceChildren(...bodyNodes.filter(Boolean), fallback);
  foot.replaceChildren(other, submit);
  dialog.showModal();
}

function textInput(name, props = {}) {
  return h("input", { name, type: "text", autocomplete: "off", spellcheck: "false", ...props });
}

function requireValue(input, message) {
  const value = input.value.trim();
  if (!value) {
    input.focus();
    toast(message, "warn");
    return null;
  }
  return value;
}

function readCount(input) {
  const value = Number.parseInt(input.value, 10);
  if (!Number.isInteger(value) || value < 1) {
    input.focus();
    toast("Enter the number of tests the checker reported as passed.", "warn");
    return null;
  }
  return String(value);
}

function openConfirm(pkgPath, seal, digest) {
  const count = textInput("testCount", { inputmode: "numeric", placeholder: "from your check output" });
  const toolchain = textInput("toolchain", { value: "gno v1.8.0" });
  const note = textInput("note", { maxlength: "280", placeholder: "optional" });
  const mismatch = digest && digest !== seal.source_hash;
  openDialog(
    `Confirm seal #${seal.id}`,
    [
      h("p", {}, "Confirm only after you ran the checker yourself. The registry accepts the confirmation only when your source hash and test count match the seal."),
      mismatch ? h("p", { class: "callout callout-bad" }, "The source on chain does not match this seal. Dispute it instead.") : null,
      codeBlock(core.checkCommand(pkgPath, seal.id), "run first"),
      field("Source hash", h("code", { class: "hash" }, digest || "unknown"), "computed in your browser from the chain"),
      field("Tests passed", count),
      field("Toolchain", toolchain),
      field("Note", note),
    ],
    "Confirm",
    () => {
      const tests = readCount(count);
      const chain = tests && requireValue(toolchain, "Enter the toolchain you used.");
      if (!tests || !chain || !digest) return null;
      return [["id", String(seal.id)], ["sourceHash", digest], ["toolchain", chain], ["testCount", tests], ["note", note.value.trim()]];
    },
    "Sign confirmation",
  );
}

function openDispute(pkgPath, seal) {
  const reason = h("textarea", { name: "reason", rows: "3", maxlength: "280", placeholder: "Which test failed, or which hash you got" });
  openDialog(
    `Dispute seal #${seal.id}`,
    [h("p", {}, "Dispute a seal when your own check does not reproduce it. Disputes outweighing confirmations mark the package as disputed."), codeBlock(core.checkCommand(pkgPath, seal.id), "run first"), field("Reason", reason)],
    "Dispute",
    () => {
      const value = requireValue(reason, "Say what did not reproduce.");
      return value ? [["id", String(seal.id)], ["reason", value]] : null;
    },
    "Sign dispute",
  );
}

function openRequest(pkgPath) {
  const note = textInput("note", { maxlength: "280", placeholder: "Why it matters to you (optional)" });
  openDialog(
    "Request verification",
    [h("p", {}, "Ask verifiers to check this package. The request stays open until the package has a confirmed seal."), field("Package", h("code", {}, pkgPath)), field("Note", note)],
    "Request",
    () => [["pkgPath", pkgPath], ["note", note.value.trim()]],
    "Sign request",
  );
}

function openSeal(pkgPath, digest, fileCount) {
  const count = textInput("testCount", { inputmode: "numeric", placeholder: "from your check output" });
  const toolchain = textInput("toolchain", { value: "gno v1.8.0" });
  const note = textInput("note", { maxlength: "280", placeholder: "optional" });
  openDialog(
    "Seal this source",
    [
      h("p", {}, "Seal only after the checker reported green on this exact source. Others will re-run it and confirm or dispute your seal."),
      codeBlock(core.checkCommand(pkgPath), "run first"),
      field("Source hash", h("code", { class: "hash" }, digest), `${fileCount} files, computed in your browser`),
      field("Tests passed", count),
      field("Toolchain", toolchain),
      field("Note", note),
    ],
    "Seal",
    () => {
      const tests = readCount(count);
      const chain = tests && requireValue(toolchain, "Enter the toolchain you used.");
      if (!tests || !chain) return null;
      return [["pkgPath", pkgPath], ["sourceHash", digest], ["toolchain", chain], ["testCount", tests], ["fileCount", String(fileCount)], ["note", note.value.trim()]];
    },
    "Sign seal",
  );
}

async function connectWallet(interactive) {
  if (!window.adena) {
    if (interactive) toast("Adena is not installed in this browser.", "warn", { href: "https://adena.app", text: "Get Adena ↗" });
    return null;
  }
  try {
    const established = await window.adena.AddEstablish("SuiteSeal");
    if (established.status !== "success" && established.type !== "ALREADY_CONNECTED") {
      if (interactive) toast(established.message || "Connection was not approved.", "warn");
      return null;
    }
    const account = await window.adena.GetAccount();
    if (account.status !== "success") {
      if (interactive) toast(account.message || "Could not read the Adena account.", "warn");
      return null;
    }
    session.wallet = { address: account.data.address, chainId: account.data.chainId };
    connectButton.textContent = core.shortAddress(session.wallet.address);
    connectButton.title = `${session.wallet.address} on ${session.wallet.chainId}`;
    connectButton.classList.add("connected");
    if (interactive && session.wallet.chainId !== config.chainId) {
      toast(`Adena is on ${session.wallet.chainId}. It will switch to ${config.chainId} when you sign.`, "info");
    }
    return session.wallet;
  } catch (error) {
    if (interactive) toast(String(error.message || error), "bad");
    return null;
  }
}

async function callRealm(func, args) {
  const wallet = session.wallet || (await connectWallet(true));
  if (!wallet) return false;
  const response = await window.adena.DoContract({
    messages: [{ type: "/vm.m_call", value: { caller: wallet.address, send: "", pkg_path: config.registry, func, args } }],
    memo: "suiteseal",
    networkInfo: { chainId: config.chainId, rpcUrl: config.rpc },
  });
  if (response.status === "success") {
    const hash = response.data?.hash || "";
    toast(`${func} recorded at block ${response.data?.height || "?"}`, "good", hash ? { href: core.gnowebLink(config, config.registry), text: "Open the registry ↗" } : null);
    return true;
  }
  const detail = response.data?.log ? core.summarizeAbciLog(response.data.log) : response.data?.error?.message || response.message;
  toast(detail || "The transaction failed.", "bad");
  return false;
}

function route() {
  session.renderToken += 1;
  const token = session.renderToken;
  const hash = decodeURIComponent(location.hash.slice(1));
  document.body.classList.toggle("is-pkg", hash.startsWith("/pkg/"));
  if (hash.startsWith("/pkg/")) {
    showPackage(hash.slice(5), token);
    loadStatsQuietly(token);
    return;
  }
  searchInput.value = "";
  showExplore(token);
}

async function loadStatsQuietly(token) {
  try {
    const summary = await core.renderJSON(config.rpc, config.registry, "json");
    if (token === session.renderToken) renderStats(summary);
  } catch {
    if (token === session.renderToken) renderStats(null);
  }
}

setupChrome();
renderStats(null);
window.addEventListener("hashchange", route);
route();
