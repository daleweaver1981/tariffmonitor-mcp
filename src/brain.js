// 2026-12-15: classification from verified precedent. The fleet AI platform (internal service, TM_BRAIN_URL) holds about 15,800
// product descriptions with the code US Customs assigned in a ruling. It returns the nearest ones; this file votes on them and
// resolves the result to TODAY's schedule, because rulings span many years and codes get renumbered.
// No language model runs on this path, so it answers well inside a client timeout. The product text goes only to our own
// server and is not stored. Data: CROSS Rulings HTS Dataset (Flexify.AI, Apache-2.0), built from public CBP rulings.
import { matchAlias } from './aliases.js';
const MAT = ['cotton', 'wool', 'silk', 'linen', 'polyester', 'nylon', 'leather', 'plastic', 'rubber', 'steel', 'iron', 'aluminum', 'copper', 'glass', 'ceramic', 'porcelain', 'wood', 'paper', 'man-made', 'synthetic', 'artificial'];
export const brainUrl = () => (process.env.TM_BRAIN_URL || '').replace(/\/+$/, '');

export async function recall(text, timeoutMs = 6000) {
  const r = await fetch(`${brainUrl()}/recall`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ task: 'hts', q: text, k: 15 }), signal: AbortSignal.timeout(timeoutMs) });
  if (!r.ok) throw new Error('memory ' + r.status);
  const j = await r.json(); return Object.assign(j.examples || [], { headings: Array.isArray(j.headings) ? j.headings : [] });
}

export function votesOf(examples) {
  const ex = examples.filter((x) => x.codes && /^\d{6,10}$/.test(x.codes[0] || ''));
  const top = Math.max(ex[0]?.score || 0, 1e-9);
  return ex.map((x) => ({ code: x.codes[0], w: Math.max(x.score / top, 1e-3) ** 8, q: x.q }));
}
export function share(votes, code, n) {
  const tot = votes.reduce((a, v) => a + v.w, 0) || 1;
  return votes.reduce((a, v) => a + (v.code.slice(0, n) === code.slice(0, n) ? v.w : 0), 0) / tot;
}
// A line that names a material the product contradicts (cotton shirt vs "Of man-made fibers") must not win on precedent alone.
export function materialConflict(text, full) {
  const t = text.toLowerCase(); const q = new Set(MAT.filter((m) => t.includes(m)));
  if (q.has('polyester') || q.has('nylon')) { q.add('man-made'); q.add('synthetic'); }
  // The first "Of <material>" in the path governs the line; a later "containing 23 percent wool" does not make it a wool line.
  const seg = full.toLowerCase().split(' > ').find((p) => MAT.some((m) => new RegExp('\\bof (?:[a-z]+ or )?' + m).test(p)));
  const f = seg ? MAT.filter((m) => new RegExp('\\b' + m).test(seg)) : [];
  return q.size > 0 && f.length > 0 && !f.some((m) => q.has(m));
}
// "women's jeans" must not resolve to a men's line, and the reverse.
export function genderConflict(text, full) {
  const w = /\b(wom[ae]n'?s?|ladies|girls?'?)\b/i; const m = /\b(m[ae]n'?s?|boys?'?)\b/i;
  const qw = w.test(text), qm = m.test(text), fw = w.test(full), fm = m.test(full);
  return (qw && !qm && fm && !fw) || (qm && !qw && fw && !fm);
}
export const level = (s6) => (s6 >= 0.85 ? 'high' : s6 >= 0.5 ? 'medium' : 'low');

// A short everyday phrase ("stainless steel water bottle") shares too few words with a ruling for precedent to lead. The tool's
// own mapping of everyday names to official headings leads there, and rulings only order the lines inside it.
export function everyday(text) {
  const a = matchAlias(text); return a && a.prefix ? [a.prefix, ...(a.alts || []).map((x) => x.prefix)].map((x) => String(x).replace(/\D/g, '')) : null;
}
const words = (t) => new Set(t.toLowerCase().replace(/[^a-z]+/g, ' ').split(' ').filter((w) => w.length > 2).map((w) => w.replace(/(es|s)$/, '')));

// How much of a short phrase the schedule line itself says, rare words counting most. "Padlocks" answers "padlock" outright.
export function wordingFit(qw, pool) {
  const docs = [...pool].map(([code, full]) => [code, words(full)]); const df = {};
  for (const w of qw) df[w] = docs.filter(([, d]) => d.has(w)).length;
  const val = (w) => Math.log(1 + (docs.length + 1) / (df[w] + 0.5)); const tot = [...qw].reduce((a, w) => a + val(w), 0) || 1;
  return new Map(docs.map(([code, d]) => [code, [...qw].reduce((a, w) => a + (d.has(w) ? val(w) : 0), 0) / tot - Math.min(0.15, Math.max(0, d.size - 8) * 0.01)]));
}

// "Brussels sprouts, packed in 1 lb bags" is sprouts, not bags: how goods are packed must not outvote what they are. The packing
// clause is set aside when the product is named before it; a description that starts with the container is left alone.
const BOX = '(?:bags?|box(?:es)?|cartons?|cases?|crates?|pouch(?:es)?|sacks?|jars?|bottles?|cans?|tins?|tubs?|trays?|drums?|packs?|packets?|packages?|packaging|containers?|sachets?|wrappers?|pallets?|clamshells?|blister packs?|polybags?)';
const PACKED = new RegExp(`[,;]?\\s*\\b(?:(?:individually |retail |vacuum )?(?:packed|packaged|put up|bagged|boxed|shipped|sold|supplied|imported)\\s+(?:in|into|inside|as)\\s+(?:[\\w.\\-/%]+\\s+){0,6}?${BOX}|in\\s+(?:an?\\s+)?\\d[\\w.\\-/]*\\s*(?:-?\\s*(?:lbs?|pounds?|oz|ounces?|kgs?|g|grams?|ml|l|lit(?:er|re)s?|gallons?|count|ct|pieces?|pack)\\b\\.?)?\\s*(?:[a-z]+\\s+){0,2}?${BOX})\\b(?:\\s+(?:of|with)\\s+\\d+)?(?:\\s+(?:each|apiece))?`, 'gi');
export function withoutPacking(text) {
  let cut = false;
  const out = text.replace(PACKED, (m, at) => { if (!/[a-z]{3,}/i.test(text.slice(0, at))) return m; cut = true; return ' '; }).replace(/\s*\bfor (?:retail|wholesale)(?: sale)?\b/gi, (m) => (cut ? '' : m)).replace(/\s+([,;.])/g, '$1').replace(/\s{2,}/g, ' ').trim();
  return out.split(/[^a-z]+/i).some((w) => w.length > 2) ? out : text;
}

const NAMED = Number(process.env.TM_NAMED || 3);
export async function classifyFromRulings(said, search, take = 3, byWords = null) {
  const text = withoutPacking(said);
  const mem = await recall(text); const votes = votesOf(mem);
  // Headings whose own wording in the schedule names the product. They lead on short everyday names, where rulings say little.
  const named = text.split(/\s+/).length <= 6 ? (mem.headings || []).filter((h) => /^\d{4}$/.test(h.heading)).slice(0, 4) : [];
  const best = votes.reduce((m, v) => Math.max(m, share(votes, v.code, 6)), 0); const n = text.split(/\s+/).length;
  // Clear precedent on a full description wins; the everyday name leads on a short phrase or where rulings disagree.
  const lead = n <= 6 || (n <= 12 && best < 0.5) ? everyday(text) : null; const qw = words(text);
  if (!votes.length && !lead && !named.length) return null;
  const pool = new Map();
  if (lead) await Promise.all(lead.slice(0, 4).map(async (p) => {
    const r = await search(p); for (const x of (r && r.ok && r.results) || []) if (String(x.hts10).startsWith(p) && /^\d{10}$/.test(String(x.hts10))) pool.set(String(x.hts10), String(x.full_description || (x.description_path || []).join(' > ')).replace(/<[^>]+>/g, ''));
  }));
  const short = n <= 6;
  await Promise.all(named.flatMap((h) => [...new Set([h.heading, String(h.code).slice(0, 8)])]).map(async (p) => {
    const r = await search(p); for (const x of (r && r.ok && r.results) || []) if (String(x.hts10).startsWith(p) && /^\d{10}$/.test(String(x.hts10))) pool.set(String(x.hts10), String(x.full_description || (x.description_path || []).join(' > ')).replace(/<[^>]+>/g, ''));
  }));
  const says = (code) => { const h = named.find((x) => code.startsWith(x.heading)); return h ? NAMED * h.share + (String(h.code).length > 4 && code.startsWith(String(h.code)) ? 0.4 : 0) + 0.5 : 0; };
  if (short && byWords) for (const c of await byWords([], text, search)) pool.set(c.code, c.full);
  await Promise.all([...new Set(votes.map((v) => v.code.slice(0, 8)))].slice(0, 12).map(async (p) => {
    for (const pre of [p, p.slice(0, 6)]) {
      const r = await search(pre); const rows = ((r && r.ok && r.results) || []).filter((x) => /^\d{10}$/.test(String(x.hts10)) && String(x.hts10).startsWith(pre));
      for (const x of rows) pool.set(String(x.hts10), String(x.full_description || (Array.isArray(x.description_path) ? x.description_path.join(' > ') : x.description || '')).replace(/<[^>]+>/g, ''));
      if (rows.length) break;
    }
  }));
  const fit = short ? wordingFit(qw, pool) : null;
  const ranked = [...pool].map(([code, full]) => ({ code, full, s6: share(votes, code, 6), fit: fit ? fit.get(code) : 0,
    s: says(code) + (fit ? 3.5 * fit.get(code) - (/(^|> )parts?\b/i.test(full) ? 0.5 : 0) : 0) + share(votes, code, 4) + 0.5 * share(votes, code, 6) + 0.3 * share(votes, code, 8) + 0.6 * share(votes, code, 10) - (materialConflict(text, full) ? (lead ? 3 : 0.6) : 0) - (genderConflict(text, full) ? (lead ? 3 : 0.6) : 0)
      + (lead ? (code.startsWith(lead[0]) ? 4 : lead.some((p) => code.startsWith(p)) ? 3 : 0) + [...words(full)].filter((w) => qw.has(w)).length * 0.3 - (/(^|> )parts?\b/i.test(full) ? 1 : 0) : 0) }))
    .sort((a, b) => b.s - a.s || (a.code < b.code ? -1 : 1));
  // One suggestion per 8-digit line: the duty rate is set at 8 digits, so siblings would repeat the same answer.
  const out = []; const seen = new Set();
  for (const c of ranked) { if (seen.has(c.code.slice(0, 8))) continue; seen.add(c.code.slice(0, 8)); out.push(c); if (out.length === take) break; }
  return out.map((c) => {
    const led = lead && lead.some((p) => c.code.startsWith(p));
    const near = votes.filter((v) => v.code.slice(0, 6) === c.code.slice(0, 6)).sort((a, b) => b.w - a.w)[0];
    const what = near ? near.q.replace(/^What is the HTS US Code for (an? |the )?/i, '').replace(/\?$/, '').slice(0, 200) : '';
    if (led) return { code: c.code, full: c.full, quote: null, confidence: materialConflict(text, c.full) || genderConflict(text, c.full) ? 'low' : 'medium', reason: `The everyday name of this product maps to heading ${c.code.slice(0, 4)}; check that the line's wording fits your item.` };
    const own = named.find((h) => c.code.startsWith(h.heading));
    if (short && own && own.says && own.share >= 0.2 && c.s6 < 0.5) return { code: c.code, full: c.full, quote: null, confidence: own.share >= 0.6 && !materialConflict(text, c.full) && !genderConflict(text, c.full) ? 'medium' : 'low', reason: `The schedule's own wording under heading ${own.heading} fits this product: "${own.says}".` };
    if (short && c.fit >= 0.6 && c.s6 < 0.5) return { code: c.code, full: c.full, quote: null, confidence: 'medium', reason: 'The schedule line itself names this product.' };
    const lv = level(c.s6); const bad = materialConflict(text, c.full) || genderConflict(text, c.full);
    return { code: c.code, full: c.full, quote: null, confidence: bad ? 'low' : short && c.fit < 0.5 ? 'low' : short && lv === 'high' ? 'medium' : lv,
      reason: near ? `US Customs rulings put a similar product (${what}) under ${near.code.slice(0, 4)}.${near.code.slice(4, 6)}.` : 'Same heading as similar products in US Customs rulings.' };
  });
}
