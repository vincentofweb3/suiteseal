"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { formatBytes, plural, relativeTime, shortHash } from "@/lib/core";
import type { ReelItem, RegistryView } from "./Spotlight";

const PHASES = [700, 900, 1200, 500];
const HOLD_MS = 4200;
const ACTIVE_MS = PHASES.reduce((sum, value) => sum + value, 0);
const CYCLE_MS = ACTIVE_MS + HOLD_MS;

function phaseAt(elapsed: number): { phase: number; progress: number } {
  let start = 0;
  for (let phase = 0; phase < PHASES.length; phase += 1) {
    if (elapsed < start + PHASES[phase]) return { phase, progress: (elapsed - start) / PHASES[phase] };
    start += PHASES[phase];
  }
  return { phase: PHASES.length, progress: 1 };
}

function Icon({ state }: { state: "pending" | "active" | "done" }) {
  if (state === "active") return <span className="spot-icon reel-spin" aria-hidden="true" />;
  return (
    <span className="spot-icon" aria-hidden="true">
      {state === "done" ? "✓" : ""}
    </span>
  );
}

function SealStep({ registry, pkgPath, shown }: { registry: RegistryView; pkgPath: string; shown: boolean }) {
  const page = `/pkg/${pkgPath}`;
  if (!shown) {
    return (
      <li className="spot-step reel-pending">
        <Icon state="pending" />
        <div>
          <strong>Registry</strong>
          <span>waiting for the result</span>
        </div>
      </li>
    );
  }
  if (registry.kind === "sealed") {
    return (
      <li className={`spot-step spot-${registry.tone} reel-pop`}>
        <span className="spot-icon" aria-hidden="true">
          ✓
        </span>
        <div>
          <strong>
            {registry.label} on chain as <Link href={`/seal/${registry.sealId}`}>seal #{registry.sealId}</Link>
          </strong>
          <span>{plural(registry.confirmations, "independent confirmation")}</span>
        </div>
      </li>
    );
  }
  return (
    <li className="spot-step spot-next reel-pop">
      <span className="spot-icon" aria-hidden="true">
        ○
      </span>
      <div>
        <strong>{registry.kind === "none" ? "Not sealed yet" : "Seal it on Gno.land"}</strong>
        <span>
          {registry.kind === "none" ? (
            <Link href={page}>Be the first verifier →</Link>
          ) : registry.kind === "missing" ? (
            "The registry realm is going live; seals will show here."
          ) : (
            "The registry could not be read just now."
          )}
        </span>
      </div>
    </li>
  );
}

export function SpotlightReel({ items, chainId, toolchain }: { items: ReelItem[]; chainId: string; toolchain: string }) {
  const [index, setIndex] = useState(0);
  const [elapsed, setElapsed] = useState(ACTIVE_MS);
  const [moving, setMoving] = useState(false);
  const paused = useRef(false);
  const jump = useRef<number | null>(null);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    setMoving(true);
    let start = performance.now();
    let pausedAt: number | null = null;
    let frame = 0;
    const tick = (now: number) => {
      if (jump.current !== null) {
        setIndex(jump.current);
        jump.current = null;
        start = now;
        pausedAt = paused.current ? now : null;
      }
      if (paused.current || document.hidden) {
        if (pausedAt === null) pausedAt = now;
      } else {
        if (pausedAt !== null) {
          start += now - pausedAt;
          pausedAt = null;
        }
        const spent = now - start;
        if (spent >= CYCLE_MS) {
          start = now;
          setIndex((current) => (current + 1) % items.length);
          setElapsed(0);
        } else {
          setElapsed(spent);
        }
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [items.length]);

  const item = items[index] ?? items[0];
  const { phase, progress } = moving ? phaseAt(elapsed) : { phase: PHASES.length, progress: 1 };
  const stateOf = (step: number) => (phase > step ? "done" : phase === step ? "active" : "pending");
  const hash = shortHash(item.sourceHash);
  const typedHash = phase > 1 ? hash : phase === 1 ? hash.slice(0, Math.ceil(hash.length * progress)) : "";
  const counted = phase > 2 ? item.passed : phase === 2 ? Math.round(item.passed * progress) : 0;

  return (
    <article
      className="spot reel"
      aria-label={`Replay of the latest scan for ${item.pkgPath}`}
      onMouseEnter={() => (paused.current = true)}
      onMouseLeave={() => (paused.current = false)}
      onFocus={() => (paused.current = true)}
      onBlur={() => (paused.current = false)}
    >
      <div className="reel-bar" aria-hidden="true">
        <span style={{ transform: `scaleX(${moving ? Math.min(1, elapsed / CYCLE_MS) : 1})` }} />
      </div>
      <div className="spot-head">
        <span className="spot-kicker">
          <span className="live-dot" aria-hidden="true" />
          Replaying the latest scan
        </span>
        <span className="spot-time">
          {index + 1}/{items.length} · {relativeTime(item.scannedAt)}
        </span>
      </div>
      <div className="reel-body" key={item.pkgPath}>
        <Link className="spot-path" href={`/pkg/${item.pkgPath}`}>
          {item.pkgPath}
        </Link>
        <ol className="spot-steps" aria-live="off">
          <li className={`spot-step reel-${stateOf(0)}`}>
            <Icon state={stateOf(0)} />
            <div>
              <strong>{phase === 0 ? `Fetching from ${chainId}…` : `Fetched from ${chainId}`}</strong>
              <span>
                {phase === 0
                  ? "every file, test files included"
                  : `${plural(item.files, "file")} · ${plural(item.testFiles, "test file")}${item.bytes ? ` · ${formatBytes(item.bytes)}` : ""}`}
              </span>
            </div>
          </li>
          <li className={`spot-step reel-${stateOf(1)}`}>
            <Icon state={stateOf(1)} />
            <div>
              <strong>{phase <= 1 ? "Hashing the chain's copy" : "Hashed the chain's copy"}</strong>
              <span className="mono" title={item.sourceHash}>
                {typedHash || "sha256 of every file"}
                {phase === 1 ? <span className="caret" aria-hidden="true" /> : null}
              </span>
            </div>
          </li>
          <li className={`spot-step reel-${stateOf(2)}`}>
            <Icon state={stateOf(2)} />
            <div>
              <strong>{phase <= 2 ? (phase === 2 ? `Running gno test… ${counted}` : "Run the tests") : `${plural(item.passed, "test")} passed`}</strong>
              <span>
                {toolchain}
                {phase > 2 && item.seconds !== null ? ` · ${item.seconds}s` : ""}
              </span>
            </div>
          </li>
          <SealStep registry={item.registry} pkgPath={item.pkgPath} shown={phase >= 3} />
        </ol>
      </div>
      <div className="spot-foot">
        <span className="reel-dots" role="group" aria-label="Packages in this replay">
          {items.map((entry, position) => (
            <button
              key={entry.pkgPath}
              type="button"
              className={position === index ? "on" : undefined}
              aria-label={`Show ${entry.pkgPath}`}
              aria-current={position === index ? "true" : undefined}
              onClick={() => {
                if (moving) jump.current = position;
                else setIndex(position);
              }}
            />
          ))}
        </span>
        <Link className="link-sm" href={`/pkg/${item.pkgPath}`}>
          Open the package →
        </Link>
      </div>
    </article>
  );
}
