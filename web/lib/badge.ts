import type { ScanEntry, SealStatus, Tone } from "./core.ts";

export interface BadgeSpec {
  label: string;
  message: string;
  tone: Tone;
}

const TONE_COLORS: Record<Tone, string> = {
  good: "#1f883d",
  info: "#0969da",
  warn: "#bf8700",
  bad: "#cf222e",
  muted: "#6e7781",
};

const NARROW = new Set("ijl.,:;'|!");
const SLIM = new Set("ftrI ()[]-/");
const WIDE = new Set("mwMW@%");

function charWidth(char: string): number {
  if (NARROW.has(char)) return 3.4;
  if (SLIM.has(char)) return 4.6;
  if (WIDE.has(char)) return 10.6;
  if (/[0-9]/.test(char)) return 7;
  if (/[A-Z]/.test(char)) return 7.6;
  return 6.8;
}

export function textWidth(text: string): number {
  let width = 0;
  for (const char of text) width += charWidth(char);
  return Math.ceil(width);
}

function escapeXml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
}

export function badgeColor(tone: Tone): string {
  return TONE_COLORS[tone] ?? TONE_COLORS.muted;
}

export function renderBadge({ label, message, tone }: BadgeSpec): string {
  const labelWidth = textWidth(label) + 12;
  const messageWidth = textWidth(message) + 12;
  const width = labelWidth + messageWidth;
  const color = badgeColor(tone);
  const safeLabel = escapeXml(label);
  const safeMessage = escapeXml(message);
  const labelX = labelWidth / 2;
  const messageX = labelWidth + messageWidth / 2;
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="20" role="img" aria-label="${safeLabel}: ${safeMessage}">`,
    `<title>${safeLabel}: ${safeMessage}</title>`,
    `<linearGradient id="s" x2="0" y2="100%"><stop offset="0" stop-color="#bbb" stop-opacity=".1"/><stop offset="1" stop-opacity=".1"/></linearGradient>`,
    `<clipPath id="r"><rect width="${width}" height="20" rx="3" fill="#fff"/></clipPath>`,
    `<g clip-path="url(#r)"><rect width="${labelWidth}" height="20" fill="#24292f"/><rect x="${labelWidth}" width="${messageWidth}" height="20" fill="${color}"/><rect width="${width}" height="20" fill="url(#s)"/></g>`,
    `<g fill="#fff" text-anchor="middle" font-family="Verdana,Geneva,DejaVu Sans,sans-serif" text-rendering="geometricPrecision" font-size="11">`,
    `<text x="${labelX}" y="15" fill="#010101" fill-opacity=".3">${safeLabel}</text><text x="${labelX}" y="14">${safeLabel}</text>`,
    `<text x="${messageX}" y="15" fill="#010101" fill-opacity=".3">${safeMessage}</text><text x="${messageX}" y="14">${safeMessage}</text>`,
    `</g></svg>`,
  ].join("");
}

export function sealBadge(status: SealStatus | "unknown", confirmations = 0): BadgeSpec {
  switch (status) {
    case "confirmed":
      return { label: "suiteseal", message: confirmations > 1 ? `confirmed ×${confirmations}` : "confirmed", tone: "good" };
    case "sealed":
      return { label: "suiteseal", message: "sealed", tone: "info" };
    case "disputed":
      return { label: "suiteseal", message: "disputed", tone: "warn" };
    case "unknown":
      return { label: "suiteseal", message: "unknown", tone: "muted" };
    default:
      return { label: "suiteseal", message: "unsealed", tone: "muted" };
  }
}

export function scanBadge(entry: ScanEntry | null): BadgeSpec {
  const label = "tests on chain";
  if (!entry) return { label, message: "not scanned", tone: "muted" };
  switch (entry.result) {
    case "pass":
      return { label, message: `${entry.passed ?? 0} passing`, tone: "good" };
    case "fail":
      return { label, message: "failing", tone: "bad" };
    case "no_tests":
      return { label, message: "no tests", tone: "muted" };
    case "timeout":
      return { label, message: "timed out", tone: "warn" };
    default:
      return { label, message: "unresolved", tone: "warn" };
  }
}
