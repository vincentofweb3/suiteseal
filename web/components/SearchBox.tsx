"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { isPkgPath, normalizeInput } from "@/lib/core";

export function SearchBox({ initial = "", compact = false, id = "search-input" }: { initial?: string; compact?: boolean; id?: string }) {
  const router = useRouter();
  const [value, setValue] = useState(initial);
  const [error, setError] = useState("");
  return (
    <form
      className={`search${compact ? " search-compact" : ""}`}
      role="search"
      onSubmit={(event) => {
        event.preventDefault();
        const pkgPath = normalizeInput(value);
        if (!isPkgPath(pkgPath)) {
          setError("Enter a package path such as gno.land/p/nt/avl/v0, p/nt/avl/v0 or a gnoweb link.");
          return;
        }
        setError("");
        router.push(`/pkg/${pkgPath}`);
      }}
    >
      <label className="sr-only" htmlFor={id}>
        Package path
      </label>
      <input
        id={id}
        name="pkg"
        type="text"
        autoComplete="off"
        spellCheck={false}
        placeholder="gno.land/p/nt/avl/v0"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
      />
      <button className="btn btn-seal" type="submit">
        Inspect
      </button>
      {error ? (
        <p className="search-error" id={`${id}-error`} role="alert">
          {error}
        </p>
      ) : null}
    </form>
  );
}
