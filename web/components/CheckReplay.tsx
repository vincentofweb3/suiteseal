"use client";

import { useEffect, useRef, useState } from "react";
import type { RegistryView } from "./Spotlight";

export interface ReplayRun {
  pkgPath: string;
  chainId: string;
  rpcHost: string;
  files: number;
  testFiles: number;
  bytes: number;
  sourceHash: string;
  toolchain: string;
  passed: number;
  seconds: number | null;
  registry: RegistryView;
}

interface Line {
  stage: number;
  label: string;
  value: string;
  tone?: "good" | "info" | "warn";
  wait?: number;
}

const STEPS: Array<[string, string]> = [
  ["Fetch from the chain", "Every file of the package is downloaded with vm/qfile: the bytes the VM runs, test files included. Nothing comes from a repository the author controls."],
  ["Re-run the tests", "The checker runs gno test on that copy and digests the source into one sha256 source hash. Your browser can recompute the same hash."],
  ["Seal, confirm, dispute", "The first verifier records a seal. Others repeat the check: a confirmation must carry the same hash and test count, or the realm rejects it."],
];

const TYPE_MS = 22;
const LINE_MS = 260;
const TEST_MS = 1500;

function linesOf(run: ReplayRun): Line[] {
  const registry =
    run.registry.kind === "sealed"
      ? { label: `◆ ${run.registry.label.toLowerCase()} · seal #${run.registry.sealId} · ${run.registry.confirmations} confirmations`, next: `✔ CONFIRM seal #${run.registry.sealId}  same hash, same count`, tone: "info" as const }
      : run.registry.kind === "none"
        ? { label: "○ unsealed", next: "✔ SEAL  nobody has sealed this source yet", tone: "good" as const }
        : { label: run.registry.kind === "missing" ? "registry not deployed" : "registry unreachable", next: "seal once the registry answers", tone: "warn" as const };
  return [
    { stage: 0, label: "network", value: `${run.chainId} · ${run.rpcHost}` },
    { stage: 0, label: "source", value: `${run.files} files from the chain · ${run.testFiles} test files · ${run.bytes.toLocaleString("en-US")} bytes` },
    { stage: 1, label: "source hash", value: run.sourceHash },
    { stage: 1, label: "toolchain", value: run.toolchain },
    { stage: 1, label: "tests", value: `✔ ${run.passed} passed${run.seconds !== null ? `  in ${run.seconds}s` : ""}`, tone: "good", wait: TEST_MS },
    { stage: 2, label: "registry", value: registry.label },
    { stage: 2, label: "next step", value: registry.next, tone: registry.tone },
  ];
}

export function CheckReplay({ run }: { run: ReplayRun }) {
  const command = `python3 tool/suiteseal.py check --pkgpath ${run.pkgPath}`;
  const lines = linesOf(run);
  const [typed, setTyped] = useState(command.length);
  const [shown, setShown] = useState(lines.length);
  const [testing, setTesting] = useState(false);
  const [round, setRound] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const started = useRef(false);

  useEffect(() => {
    const node = root.current;
    if (!node || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timers: Array<ReturnType<typeof setTimeout>> = [];
    const play = () => {
      setTyped(0);
      setShown(0);
      setTesting(false);
      let at = 300;
      for (let count = 1; count <= command.length; count += 1) {
        timers.push(setTimeout(() => setTyped(count), at));
        at += TYPE_MS;
      }
      at += 350;
      lines.forEach((line, position) => {
        if (line.wait) {
          timers.push(setTimeout(() => setTesting(true), at));
          at += line.wait;
          timers.push(setTimeout(() => setTesting(false), at));
        }
        timers.push(setTimeout(() => setShown(position + 1), at));
        at += LINE_MS;
      });
    };
    if (round > 0) {
      play();
      return () => timers.forEach(clearTimeout);
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (started.current || !entries.some((entry) => entry.isIntersecting)) return;
        started.current = true;
        observer.disconnect();
        play();
      },
      { threshold: 0.35 },
    );
    if (!started.current) {
      setTyped(0);
      setShown(0);
      observer.observe(node);
    }
    return () => {
      observer.disconnect();
      timers.forEach(clearTimeout);
    };
  }, [round]);

  const done = typed >= command.length && shown >= lines.length;
  const stage = typed < command.length ? 0 : testing ? 1 : shown === 0 ? 0 : done ? 3 : lines[shown - 1].stage;

  return (
    <div className="replay" ref={root}>
      <ol className="replay-steps">
        {STEPS.map(([title, text], position) => (
          <li key={title} className={stage === position ? "on" : stage > position ? "done" : undefined}>
            <span className="replay-num">{stage > position ? "✓" : position + 1}</span>
            <div>
              <h3>{title}</h3>
              <p>{text}</p>
            </div>
          </li>
        ))}
      </ol>
      <div className="term" aria-label={`Checker output for ${run.pkgPath}`}>
        <div className="term-bar">
          <span className="term-dots" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
          <span className="term-title">terminal · replayed from the latest scan</span>
          <button type="button" className="term-replay" onClick={() => setRound((value) => value + 1)} disabled={!done}>
            ↻ Replay
          </button>
        </div>
        <pre className="term-body">
          <span className="term-cmd">
            <span className="term-prompt">$ </span>
            {command.slice(0, typed)}
            {typed < command.length ? <span className="caret" aria-hidden="true" /> : null}
          </span>
          {typed >= command.length ? <span className="term-head">SuiteSeal · check {run.pkgPath}</span> : null}
          {lines.slice(0, shown).map((line) => (
            <span key={line.label} className="term-line">
              <span className="term-label">{line.label}</span>
              <span className={line.tone ? `term-value term-${line.tone}` : "term-value"}>{line.value}</span>
            </span>
          ))}
          {testing ? (
            <span className="term-line">
              <span className="term-label">tests</span>
              <span className="term-value term-run">
                <span className="reel-spin" aria-hidden="true" /> running gno test on the chain&apos;s copy…
              </span>
            </span>
          ) : null}
        </pre>
      </div>
    </div>
  );
}
