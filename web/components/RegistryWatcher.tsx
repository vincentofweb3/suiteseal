"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import type { RegistrySummary } from "@/lib/core";
import { useApp } from "./Providers";

const EVERY_MS = 20_000;

function fingerprint(summary: RegistrySummary): string {
  const latest = (summary.latest ?? []).map((seal) => `${seal.id}.${seal.status}.${seal.confirmations?.length ?? 0}.${seal.disputes?.length ?? 0}`);
  return [summary.seals, summary.confirmations, summary.disputes, summary.open_requests, summary.closed_requests, summary.homepage ?? "", ...latest].join(":");
}

function describe(previous: RegistrySummary, next: RegistrySummary): string {
  if (next.seals > previous.seals) {
    const newest = next.latest?.[0];
    return newest ? `New seal #${newest.id} on ${newest.pkg_path}` : "A new seal was recorded";
  }
  if (next.confirmations > previous.confirmations) return "A seal was just confirmed on chain";
  if (next.disputes > previous.disputes) return "A seal was just disputed on chain";
  if (next.open_requests > previous.open_requests) return "A new verification request was opened";
  const withdrawn = (next.latest ?? []).find((seal) => seal.status === "withdrawn" && previous.latest?.some((before) => before.id === seal.id && before.status !== "withdrawn"));
  if (withdrawn) return `Seal #${withdrawn.id} was withdrawn by its sealer`;
  return "The registry changed on chain";
}

export function RegistryWatcher() {
  const router = useRouter();
  const { toast } = useApp();
  const last = useRef<{ key: string; summary: RegistrySummary } | null>(null);

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tick = async () => {
      if (document.visibilityState === "visible") {
        try {
          const response = await fetch("/api/registry");
          const body = (await response.json()) as { summary?: RegistrySummary | null };
          const summary = body.summary;
          if (!cancelled && summary) {
            const key = fingerprint(summary);
            const previous = last.current;
            last.current = { key, summary };
            if (previous && previous.key !== key) {
              toast(`${describe(previous.summary, summary)}. This page just updated.`, "good");
              router.refresh();
            }
          }
        } catch {}
      }
      if (!cancelled) timer = setTimeout(tick, EVERY_MS);
    };
    void tick();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [router, toast]);

  return null;
}
