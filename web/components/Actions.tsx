"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { config } from "@/lib/config";
import { checkCommand, gnokeyCommand, txLink, type ArgumentPairs } from "@/lib/core";
import { CodeBlock } from "./CodeBlock";
import { useApp } from "./Providers";

export type Action =
  | { kind: "seal"; pkgPath: string; digest: string; fileCount: number; scanTests?: number | null }
  | { kind: "confirm"; pkgPath: string; sealId: number; sealHash: string; sealTests: number; digest: string | null }
  | { kind: "dispute"; pkgPath: string; sealId: number }
  | { kind: "withdraw"; pkgPath: string; sealId: number }
  | { kind: "request"; pkgPath: string };

const FUNCTIONS: Record<Action["kind"], string> = { seal: "Seal", confirm: "Confirm", dispute: "Dispute", withdraw: "Withdraw", request: "Request" };
const TITLES: Record<Action["kind"], string> = {
  seal: "Seal this source",
  confirm: "Confirm a seal",
  dispute: "Dispute a seal",
  withdraw: "Withdraw your seal",
  request: "Request verification",
};

function hasSealId(action: Action): action is Extract<Action, { sealId: number }> {
  return action.kind === "confirm" || action.kind === "dispute" || action.kind === "withdraw";
}

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      {children}
      {hint ? <span className="field-hint">{hint}</span> : null}
    </label>
  );
}

function ActionDialog({ action, onClose }: { action: Action; onClose: () => void }) {
  const { callRealm } = useApp();
  const dialog = useRef<HTMLDialogElement>(null);
  const [tests, setTests] = useState(action.kind === "seal" && action.scanTests ? String(action.scanTests) : "");
  const [attested, setAttested] = useState(false);
  const [toolchain, setToolchain] = useState("gno v1.8.0");
  const [note, setNote] = useState("");
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  const [fallback, setFallback] = useState<ArgumentPairs | null>(null);

  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
  }, []);

  const build = (): ArgumentPairs | null => {
    const count = Number.parseInt(tests, 10);
    const needsCount = action.kind === "seal" || action.kind === "confirm";
    if (needsCount && (!Number.isInteger(count) || count < 1)) {
      setProblem("Enter the number of tests your checker run reported as passed.");
      return null;
    }
    if (needsCount && !toolchain.trim()) {
      setProblem("Enter the toolchain you ran the tests with.");
      return null;
    }
    if (needsCount && !attested) {
      setProblem("Tick the box once your own checker run printed this number.");
      return null;
    }
    if (action.kind === "dispute" && !note.trim()) {
      setProblem("Say what did not reproduce.");
      return null;
    }
    setProblem("");
    switch (action.kind) {
      case "seal":
        return [["pkgPath", action.pkgPath], ["sourceHash", action.digest], ["toolchain", toolchain.trim()], ["testCount", String(count)], ["fileCount", String(action.fileCount)], ["note", note.trim()]];
      case "confirm":
        if (!action.digest) {
          setProblem("The source hash could not be computed, so this cannot be confirmed here.");
          return null;
        }
        return [["id", String(action.sealId)], ["sourceHash", action.digest], ["toolchain", toolchain.trim()], ["testCount", String(count)], ["note", note.trim()]];
      case "dispute":
        return [["id", String(action.sealId)], ["reason", note.trim()]];
      case "withdraw":
        return [["id", String(action.sealId)]];
      case "request":
        return [["pkgPath", action.pkgPath], ["note", note.trim()]];
    }
  };

  const submit = async () => {
    const args = build();
    if (!args) return;
    setBusy(true);
    const result = await callRealm(FUNCTIONS[action.kind], args.map(([, value]) => value));
    setBusy(false);
    if (result.ok) dialog.current?.close();
    else setProblem(result.error);
  };

  const mismatch = action.kind === "confirm" && action.digest && action.digest !== action.sealHash;
  const entered = Number.parseInt(tests, 10);
  const scanTests = action.kind === "seal" ? action.scanTests ?? null : null;
  const differsFromScan = scanTests !== null && Number.isInteger(entered) && entered !== scanTests;
  const link = fallback ? txLink(config, FUNCTIONS[action.kind], fallback) : null;

  return (
    <dialog ref={dialog} className="dialog" onClose={onClose}>
      <div className="dialog-head">
        <h3>{hasSealId(action) ? `${TITLES[action.kind]} #${action.sealId}` : TITLES[action.kind]}</h3>
        <button className="icon-btn" type="button" aria-label="Close" onClick={() => dialog.current?.close()}>
          ✕
        </button>
      </div>
      <div className="dialog-body">
        {action.kind === "seal" ? <p>Seal only after the checker reported green on this exact source. Others will re-run it and confirm or dispute your seal.</p> : null}
        {action.kind === "confirm" ? (
          <p>
            Confirm only after you ran the checker yourself. The registry accepts the confirmation only when your source hash and test count match the seal ({action.sealTests} passed).
          </p>
        ) : null}
        {action.kind === "dispute" ? <p>Dispute a seal when your own check does not reproduce it. When disputes outweigh confirmations, the package is marked disputed.</p> : null}
        {action.kind === "request" ? <p>Ask verifiers to check this package. The request stays open until the package has a confirmed seal.</p> : null}
        {action.kind === "withdraw" ? (
          <p>
            Withdraw seal #{action.sealId} if it was recorded with the wrong result. It stays on record as withdrawn and no longer decides the package&apos;s status. You
            can then seal the same source again with the number your checker printed.
          </p>
        ) : null}
        {mismatch ? <p className="callout callout-bad">The source on chain does not match this seal. Dispute it instead.</p> : null}
        {action.kind === "seal" || action.kind === "confirm" || action.kind === "dispute" ? (
          <CodeBlock title="run first" code={checkCommand(action.pkgPath, action.kind === "seal" ? null : action.sealId)} />
        ) : null}
        {action.kind === "request" ? (
          <Field label="Package">
            <code className="hash">{action.pkgPath}</code>
          </Field>
        ) : null}
        {action.kind === "seal" || action.kind === "confirm" ? (
          <>
            <Field label="Source hash" hint="computed from the chain's copy">
              <code className="hash">{action.digest ?? "unknown"}</code>
            </Field>
            <Field
              label="Tests passed"
              hint={
                action.kind === "confirm"
                  ? `the number your checker printed; the realm only accepts ${action.sealTests}`
                  : scanTests !== null
                    ? `the number your checker printed; the latest scan counted ${scanTests} for this exact source`
                    : "the number your checker printed"
              }
            >
              <input inputMode="numeric" value={tests} onChange={(event) => setTests(event.target.value)} placeholder="from the checker's output" />
            </Field>
            {differsFromScan ? (
              <p className="callout callout-warn">
                The latest scan of this exact source counted {scanTests} passing tests, not {entered}. Seal only the number your own checker run printed.
              </p>
            ) : null}
            <Field label="Toolchain">
              <input value={toolchain} onChange={(event) => setToolchain(event.target.value)} />
            </Field>
          </>
        ) : null}
        {action.kind === "seal" || action.kind === "confirm" ? (
          <label className="attest">
            <input type="checkbox" checked={attested} onChange={(event) => setAttested(event.target.checked)} />
            <span>
              I ran the checker on this exact source and it printed {Number.isInteger(entered) ? entered : "this number of"} passed tests.
            </span>
          </label>
        ) : null}
        {action.kind === "withdraw" ? null : action.kind === "dispute" ? (
          <Field label="Reason">
            <textarea rows={3} maxLength={280} value={note} onChange={(event) => setNote(event.target.value)} placeholder="Which test failed, or which hash you got" />
          </Field>
        ) : (
          <Field label="Note" hint="optional, up to 280 characters">
            <input maxLength={280} value={note} onChange={(event) => setNote(event.target.value)} />
          </Field>
        )}
        {problem ? (
          <p className="callout callout-warn" role="alert">
            {problem}
          </p>
        ) : null}
        {fallback ? (
          <div className="fallback">
            <p className="muted small">No Adena? Open the prefilled call on gnoweb, or run it with gnokey.</p>
            {link ? (
              <a className="btn btn-ghost btn-sm" href={link} target="_blank" rel="noopener noreferrer">
                Open on gnoweb ↗
              </a>
            ) : null}
            <CodeBlock title="gnokey" code={gnokeyCommand(config, FUNCTIONS[action.kind], fallback)} />
          </div>
        ) : null}
      </div>
      <div className="dialog-foot">
        <button
          className="btn btn-ghost"
          type="button"
          onClick={() => {
            const args = build();
            if (args) setFallback(args);
          }}
        >
          Other ways to sign
        </button>
        <button className="btn btn-seal" type="button" disabled={busy} onClick={submit}>
          {busy ? "Waiting for Adena…" : `Sign ${FUNCTIONS[action.kind].toLowerCase()}`}
        </button>
      </div>
    </dialog>
  );
}

export function ActionButton({ action, label, variant = "ghost" }: { action: Action; label: string; variant?: "ghost" | "dark" | "seal" }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={`btn btn-${variant} btn-sm`} onClick={() => setOpen(true)}>
        {label}
      </button>
      {open ? <ActionDialog action={action} onClose={() => setOpen(false)} /> : null}
    </>
  );
}
