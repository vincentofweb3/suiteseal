"use client";

import { useState } from "react";
import { config } from "@/lib/config";
import { fetchPackage, sourceHash } from "@/lib/core";

type State = { phase: "idle" } | { phase: "running"; done: number; total: number } | { phase: "done"; hash: string } | { phase: "failed"; error: string };

export function VerifyInBrowser({ pkgPath, serverHash }: { pkgPath: string; serverHash: string }) {
  const [state, setState] = useState<State>({ phase: "idle" });
  const host = new URL(config.rpc).host;

  const run = async () => {
    setState({ phase: "running", done: 0, total: 0 });
    try {
      const files = await fetchPackage(config.rpc, pkgPath, {
        init: { cache: "no-store" },
        onProgress: (done, total) => setState({ phase: "running", done, total }),
      });
      setState({ phase: "done", hash: await sourceHash(files) });
    } catch (error) {
      setState({ phase: "failed", error: String((error as Error)?.message ?? error) });
    }
  };

  return (
    <div className="verify">
      {state.phase === "idle" ? (
        <button type="button" className="btn btn-ghost btn-sm" onClick={run}>
          Re-check in my browser
        </button>
      ) : null}
      {state.phase === "running" ? (
        <span className="muted small">
          <span className="spinner" aria-hidden="true" /> Downloading {state.total ? `${state.done} of ${state.total} files` : "the file list"} from {host}…
        </span>
      ) : null}
      {state.phase === "done" ? (
        state.hash === serverHash ? (
          <span className="match match-good">✓ Your browser fetched the files from {host} and got the same hash</span>
        ) : (
          <span className="match match-bad">✗ Your browser computed {state.hash.slice(0, 12)}…, which differs from this page</span>
        )
      ) : null}
      {state.phase === "failed" ? (
        <span className="match match-bad">
          Could not re-check: {state.error}{" "}
          <button type="button" className="link-btn" onClick={run}>
            Try again
          </button>
        </span>
      ) : null}
    </div>
  );
}
