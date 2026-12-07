"use client";

import { useEffect, useState } from "react";
import { formatIso, relativeTime } from "@/lib/core";

export function TimeAgo({ iso, className }: { iso: string | null | undefined; className?: string }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);
  return (
    <time className={className} dateTime={iso ?? undefined} title={formatIso(iso)} suppressHydrationWarning>
      {relativeTime(iso, now)}
    </time>
  );
}
