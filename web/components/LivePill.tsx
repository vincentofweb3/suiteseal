"use client";

import { useEffect, useState } from "react";

type LinkState = "connecting" | "live" | "down";

export function LivePill({ network, chainId, rpc }: { network: string; chainId: string; rpc: string }) {
  const [height, setHeight] = useState<number | null>(null);
  const [state, setState] = useState<LinkState>("connecting");

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tick = async () => {
      if (document.visibilityState === "visible") {
        try {
          const response = await fetch("/api/status", { cache: "no-store" });
          const body = (await response.json()) as { height?: number };
          if (!cancelled) {
            if (typeof body.height === "number") {
              setHeight(body.height);
              setState("live");
            } else {
              setState("down");
            }
          }
        } catch {
          if (!cancelled) setState("down");
        }
      }
      if (!cancelled) timer = setTimeout(tick, 6000);
    };
    void tick();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, []);

  const title =
    state === "live" && height !== null
      ? `${chainId} · latest block ${height.toLocaleString("en-US")} · ${rpc}`
      : state === "down"
        ? `${chainId} · the RPC did not answer · ${rpc}`
        : `${chainId} · ${rpc}`;

  return (
    <span className={`net-pill net-${state}`} title={title}>
      <span className="dot" aria-hidden="true" />
      <span>{network}</span>
      {height !== null ? <span className="net-height">#{height.toLocaleString("en-US")}</span> : null}
    </span>
  );
}
