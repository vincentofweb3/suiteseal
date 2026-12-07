"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { healthHref, type ScanQuery } from "@/lib/core";

export interface ExplorerChip {
  value: ScanQuery["result"];
  label: string;
  count: number;
}

const KINDS: Array<[ScanQuery["kind"], string]> = [
  ["all", "Everything"],
  ["p", "Packages"],
  ["r", "Realms"],
];

export function HealthExplorer({ query, chips, kindCounts, children }: { query: ScanQuery; chips: ExplorerChip[]; kindCounts: Record<"all" | "p" | "r", number>; children: ReactNode }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [text, setText] = useState(query.q);
  const input = useRef<HTMLInputElement>(null);

  const go = (change: Partial<ScanQuery>) => start(() => router.replace(healthHref(query, change), { scroll: false }));

  useEffect(() => {
    const wanted = text.trim().toLowerCase();
    if (wanted === query.q) return;
    const timer = setTimeout(() => start(() => router.replace(healthHref(query, { q: wanted }), { scroll: false })), 280);
    return () => clearTimeout(timer);
  }, [text, query, router]);

  useEffect(() => {
    const focus = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (event.key !== "/" || target?.closest("input, textarea, select, [contenteditable]")) return;
      event.preventDefault();
      input.current?.focus();
    };
    document.addEventListener("keydown", focus);
    return () => document.removeEventListener("keydown", focus);
  }, []);

  return (
    <>
      <div className="filters">
        <div className="chips" role="group" aria-label="Filter by result">
          {chips.map((chip) => (
            <button key={chip.value} type="button" aria-pressed={query.result === chip.value} className={`chip chip-${chip.value}${query.result === chip.value ? " chip-on" : ""}`} onClick={() => go({ result: chip.value })}>
              {chip.label} <span className="chip-count">{chip.count.toLocaleString("en-US")}</span>
            </button>
          ))}
        </div>
        <div className="filters-row">
          <div className="seg" role="group" aria-label="Filter by kind">
            {KINDS.map(([kind, label]) => (
              <button key={kind} type="button" aria-pressed={query.kind === kind} className={query.kind === kind ? "on" : undefined} onClick={() => go({ kind })}>
                {label} <span className="seg-count">{kindCounts[kind].toLocaleString("en-US")}</span>
              </button>
            ))}
          </div>
          <label className="live-search">
            <span className="sr-only">Filter by path</span>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="11" cy="11" r="6.5" />
              <path d="M16 16l4.5 4.5" />
            </svg>
            <input ref={input} type="search" value={text} onChange={(event) => setText(event.target.value)} placeholder="Filter by path, e.g. avl" autoComplete="off" spellCheck={false} />
            {pending ? <span className="spinner" aria-label="Updating" /> : <kbd>/</kbd>}
          </label>
        </div>
      </div>
      <div className={`health-results${pending ? " is-pending" : ""}`} aria-busy={pending}>
        {children}
      </div>
    </>
  );
}
