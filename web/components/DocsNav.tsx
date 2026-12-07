"use client";

import { useEffect, useState } from "react";

export function DocsNav({ sections }: { sections: Array<[string, string]> }) {
  const [active, setActive] = useState(sections[0]?.[0] ?? "");

  useEffect(() => {
    const visible = new Map<string, number>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) visible.set(entry.target.id, entry.isIntersecting ? entry.intersectionRatio : 0);
        const best = sections.map(([id]) => id).find((id) => (visible.get(id) ?? 0) > 0);
        if (best) setActive(best);
      },
      { rootMargin: "-80px 0px -55% 0px", threshold: [0, 0.01, 0.25] },
    );
    for (const [id] of sections) {
      const element = document.getElementById(id);
      if (element) observer.observe(element);
    }
    return () => observer.disconnect();
  }, [sections]);

  return (
    <nav className="docs-nav" aria-label="On this page">
      <span className="docs-nav-title">On this page</span>
      {sections.map(([id, label]) => (
        <a key={id} href={`#${id}`} className={active === id ? "on" : undefined} aria-current={active === id ? "true" : undefined}>
          {label}
        </a>
      ))}
    </nav>
  );
}
