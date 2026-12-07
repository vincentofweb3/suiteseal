import assert from "node:assert/strict";
import { test } from "node:test";
import { renderBadge, scanBadge, sealBadge, textWidth } from "../lib/badge.ts";

test("badges grow with their text", () => {
  assert.ok(textWidth("confirmed ×3") > textWidth("sealed"));
  const short = renderBadge({ label: "suiteseal", message: "sealed", tone: "info" });
  const long = renderBadge({ label: "suiteseal", message: "confirmed ×12", tone: "good" });
  const widthOf = (svg: string) => Number(svg.match(/^<svg[^>]* width="(\d+)"/)?.[1]);
  assert.ok(widthOf(long) > widthOf(short));
});

test("badge text is escaped", () => {
  const svg = renderBadge({ label: "a<b", message: `"x"&'y'`, tone: "bad" });
  assert.ok(!svg.includes("a<b") && svg.includes("a&lt;b") && svg.includes("&quot;x&quot;&amp;&apos;y&apos;"));
  assert.ok(svg.includes("#cf222e"));
});

test("seal and scan badges say what the data says", () => {
  assert.deepEqual(sealBadge("confirmed", 3), { label: "suiteseal", message: "confirmed ×3", tone: "good" });
  assert.equal(sealBadge("confirmed", 1).message, "confirmed");
  assert.equal(sealBadge("unsealed").message, "unsealed");
  assert.equal(sealBadge("unknown").tone, "muted");
  assert.equal(scanBadge(null).message, "not scanned");
  assert.equal(scanBadge({ pkg_path: "gno.land/p/x/y", result: "pass", passed: 82, scanned_at: "" }).message, "82 passing");
  assert.equal(scanBadge({ pkg_path: "gno.land/p/x/y", result: "fail", scanned_at: "" }).tone, "bad");
});
