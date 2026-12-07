"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { isAddress, isPkgPath, normalizeInput } from "@/lib/core";
import { CopyButton } from "./CopyButton";

type Param = { kind: "pkg" | "seal" | "address" | "result"; label: string; initial: string };

interface Endpoint {
  id: string;
  title: string;
  path: string;
  blurb: string;
  param?: Param;
  build: (value: string) => string | { error: string };
}

const RESULT_FILTERS = ["summary", "fail", "error", "pass", "no_tests"];

const ENDPOINTS: Endpoint[] = [
  {
    id: "pkg",
    title: "Package",
    path: "/api/pkg/{path}",
    blurb: "The source hash and file list computed from the chain, the registry's seals for the package, and its latest scan result.",
    param: { kind: "pkg", label: "Package path", initial: "gno.land/p/nt/avl/v0" },
    build: (value) => {
      const pkgPath = normalizeInput(value);
      return isPkgPath(pkgPath) ? `/api/pkg/${pkgPath}` : { error: "Enter a package path such as gno.land/p/nt/avl/v0." };
    },
  },
  {
    id: "seal",
    title: "Seal",
    path: "/api/seal/{id}",
    blurb: "One seal with its confirmations and disputes.",
    param: { kind: "seal", label: "Seal id", initial: "1" },
    build: (value) => {
      const id = Number.parseInt(value, 10);
      return Number.isInteger(id) && id > 0 && String(id) === value.trim() ? `/api/seal/${id}` : { error: "A seal id is a positive whole number." };
    },
  },
  {
    id: "registry",
    title: "Registry",
    path: "/api/registry",
    blurb: "Registry totals, the latest seals and the top verifiers.",
    build: () => "/api/registry",
  },
  {
    id: "requests",
    title: "Requests",
    path: "/api/requests",
    blurb: "Packages waiting for verification, most requested first.",
    build: () => "/api/requests",
  },
  {
    id: "health",
    title: "Testnet health",
    path: "/api/health",
    blurb: "The latest testnet scan. Without a filter it returns the summary; ?result= lists the packages with that result.",
    param: { kind: "result", label: "Result", initial: "summary" },
    build: (value) => (value === "summary" ? "/api/health" : `/api/health?result=${encodeURIComponent(value)}`),
  },
  {
    id: "status",
    title: "Chain status",
    path: "/api/status",
    blurb: "The latest block height and time of the network, as the RPC reports it.",
    build: () => "/api/status",
  },
  {
    id: "account",
    title: "Account",
    path: "/api/account/{address}",
    blurb: "The GNOT balance and transaction count of a gno.land address.",
    param: { kind: "address", label: "Address", initial: "g1lahfatu8czeut3706drv7a63jrjxv0q57u9dr0" },
    build: (value) => (isAddress(value.trim()) ? `/api/account/${value.trim()}` : { error: "Enter a g1… address." }),
  },
];

const MAX_CHARS = 40_000;
const TOKEN = /("(?:\\u[a-fA-F0-9]{4}|\\[^u]|[^\\"])*"(?:\s*:)?|\b(?:true|false|null)\b|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)/g;

function highlight(text: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  let last = 0;
  let index = 0;
  for (const match of text.matchAll(TOKEN)) {
    const at = match.index ?? 0;
    if (at > last) nodes.push(text.slice(last, at));
    const token = match[0];
    const kind = token.startsWith('"') ? (token.trimEnd().endsWith(":") ? "j-key" : "j-str") : /^(true|false)$/.test(token) ? "j-bool" : token === "null" ? "j-null" : "j-num";
    nodes.push(
      <span key={index++} className={kind}>
        {token}
      </span>,
    );
    last = at + token.length;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
}

type Result =
  | { phase: "idle" }
  | { phase: "loading"; url: string }
  | { phase: "done"; url: string; status: number; ms: number; bytes: number; text: string; truncated: boolean }
  | { phase: "failed"; url: string; error: string };

export function ApiPlayground({ site }: { site: string }) {
  const [selected, setSelected] = useState(ENDPOINTS[0].id);
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries(ENDPOINTS.filter((e) => e.param).map((e) => [e.id, e.param!.initial])));
  const [result, setResult] = useState<Result>({ phase: "idle" });
  const [problem, setProblem] = useState("");
  const request = useRef(0);
  const endpoint = ENDPOINTS.find((item) => item.id === selected) ?? ENDPOINTS[0];
  const value = values[endpoint.id] ?? "";
  const built = endpoint.build(value);
  const curl = typeof built === "string" ? `curl -s ${site}${built}` : "";

  const send = useCallback(async (target: Endpoint, input: string) => {
    const url = target.build(input);
    if (typeof url !== "string") {
      setProblem(url.error);
      return;
    }
    setProblem("");
    const ticket = ++request.current;
    setResult({ phase: "loading", url });
    const started = performance.now();
    try {
      const response = await fetch(url, { cache: "no-store" });
      const raw = await response.text();
      const ms = Math.round(performance.now() - started);
      if (ticket !== request.current) return;
      let pretty = raw;
      try {
        pretty = JSON.stringify(JSON.parse(raw), null, 2);
      } catch {}
      const truncated = pretty.length > MAX_CHARS;
      setResult({ phase: "done", url, status: response.status, ms, bytes: new TextEncoder().encode(raw).length, text: truncated ? pretty.slice(0, MAX_CHARS) : pretty, truncated });
    } catch (error) {
      if (ticket === request.current) setResult({ phase: "failed", url, error: String((error as Error)?.message ?? error) });
    }
  }, []);

  useEffect(() => {
    void send(ENDPOINTS[0], ENDPOINTS[0].param!.initial);
  }, [send]);

  const body = useMemo(() => (result.phase === "done" ? highlight(result.text) : null), [result]);

  return (
    <div className="playground card">
      <div className="pg-endpoints" role="tablist" aria-label="Endpoints">
        {ENDPOINTS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={item.id === endpoint.id}
            className={`pg-endpoint${item.id === endpoint.id ? " on" : ""}`}
            onClick={() => {
              setSelected(item.id);
              setProblem("");
              void send(item, values[item.id] ?? "");
            }}
          >
            <span className="pg-method">GET</span>
            <span className="pg-path">{item.path}</span>
          </button>
        ))}
      </div>
      <div className="pg-main">
        <div className="pg-head">
          <h3>{endpoint.title}</h3>
          <p className="muted small">{endpoint.blurb}</p>
        </div>
        <form
          className="pg-form"
          onSubmit={(event) => {
            event.preventDefault();
            void send(endpoint, value);
          }}
        >
          {endpoint.param ? (
            <label className="pg-param">
              <span>{endpoint.param.label}</span>
              {endpoint.param.kind === "result" ? (
                <select value={value} onChange={(event) => setValues((all) => ({ ...all, [endpoint.id]: event.target.value }))}>
                  {RESULT_FILTERS.map((option) => (
                    <option key={option} value={option}>
                      {option === "summary" ? "summary only" : `result = ${option}`}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  value={value}
                  spellCheck={false}
                  autoComplete="off"
                  inputMode={endpoint.param.kind === "seal" ? "numeric" : undefined}
                  onChange={(event) => setValues((all) => ({ ...all, [endpoint.id]: event.target.value }))}
                />
              )}
            </label>
          ) : null}
          <button className="btn btn-seal" type="submit" disabled={result.phase === "loading"}>
            {result.phase === "loading" ? "Sending…" : "Send request"}
          </button>
        </form>
        {problem ? (
          <p className="callout callout-warn small" role="alert">
            {problem}
          </p>
        ) : null}
        {curl ? (
          <div className="pg-curl">
            <code>{curl}</code>
            <CopyButton text={curl} label="Copy curl" />
          </div>
        ) : null}
        <div className="pg-response" aria-live="polite">
          <div className="pg-response-head">
            {result.phase === "done" ? (
              <>
                <span className={`pg-status ${result.status < 300 ? "ok" : result.status < 500 ? "warn" : "bad"}`}>{result.status}</span>
                <span className="mono small">{result.url}</span>
                <span className="pg-metrics">
                  {result.ms} ms · {(result.bytes / 1024).toFixed(1)} KB
                </span>
              </>
            ) : result.phase === "loading" ? (
              <>
                <span className="pg-status wait">···</span>
                <span className="mono small">{result.url}</span>
              </>
            ) : result.phase === "failed" ? (
              <>
                <span className="pg-status bad">ERR</span>
                <span className="small">{result.error}</span>
              </>
            ) : (
              <span className="muted small">Pick an endpoint and send a request.</span>
            )}
            {result.phase === "done" ? <CopyButton text={result.text} label="Copy JSON" /> : null}
          </div>
          <pre className={`pg-body${result.phase === "loading" ? " is-loading" : ""}`}>
            {result.phase === "loading" ? <span className="skeleton pg-skeleton" /> : <code>{body}</code>}
          </pre>
          {result.phase === "done" && result.truncated ? (
            <p className="muted small pg-truncated">
              Showing the first {MAX_CHARS.toLocaleString("en-US")} characters.{" "}
              <a href={result.url} target="_blank" rel="noopener noreferrer">
                Open the full response ↗
              </a>
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}
