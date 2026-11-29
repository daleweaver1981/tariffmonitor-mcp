// Default (TM_CLASSIFY_PHOTOS unset): classify_product is advertised as text-only and photo input is refused.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TOOLS } from '../src/tools.js';
import { loadImage } from '../src/classify.js';
test('photos off by default: listing offers text only', () => {
  const t = TOOLS.find((x) => x.name === 'classify_product');
  assert.ok(t);
  assert.deepEqual(Object.keys(t.inputSchema.properties).sort(), ['description', 'origin_country']);
  assert.deepEqual(t.inputSchema.required, ['description']);
  assert.doesNotMatch(t.description, /photo|image/i);
});
test('photos off by default: loadImage refuses', async () => {
  await assert.rejects(() => loadImage({ image_url: 'https://example.org/a.jpg' }), /not available yet/);
});
// 28 Nov 2026: the MCP server instructions (sent to every client on initialize) advertised photos while the
// flag was off. Evaluate the real FREE_INSTRUCTIONS expression from http.js with photos off and on.
import fs from "node:fs";
test("photos off: server instructions and README do not offer photos", () => {
  const src = fs.readFileSync(new URL("../src/http.js", import.meta.url), "utf8");
  const m = src.match(/const FREE_INSTRUCTIONS = ([\s\S]*?);\n/);
  assert.ok(m, "FREE_INSTRUCTIONS not found");
  const build = (on) => new Function("FREE_PER_IP_DAY", "EXCLUSION_END_SHORT", "NPM_URL", "CLASSIFY_PHOTOS", "return " + m[1])(25, "x", "y", on);
  assert.doesNotMatch(build(false), /photo|image/i);
  assert.match(build(true), /photo/);
  const row = fs.readFileSync(new URL("../README.md", import.meta.url), "utf8").split("\n").find((l) => l.startsWith("| `classify_product`"));
  assert.ok(row && /switched off/.test(row) && !/counts as 2/.test(row));
});
