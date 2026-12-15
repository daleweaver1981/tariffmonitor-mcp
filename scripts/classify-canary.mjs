// Daily: calls the PUBLIC classify_product the way an assistant does. Fails on a wrong first answer, a slow answer or an error.
// Why: the tool once took over two minutes per call, so every client gave up, and nothing noticed.
//   node scripts/classify-canary.mjs          exit 1 + one line per problem
const URL_ = process.env.MCP_URL || 'https://adcreator-ai.com/mcp-free'; const MAX_MS = 15000;
const CASES = [["men's 100% cotton knitted t-shirt, short sleeve", '610910'], ["men's pullover sweater, 100% merino wool, knitted, long sleeves, crew neck", '611011'], ['stainless steel insulated water bottle', '732393']];
const bad = [];
for (const [description, want] of CASES) {
  const t = Date.now();
  try {
    const r = await fetch(URL_, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', 'user-agent': 'fleet-classify-canary/1.0' }, signal: AbortSignal.timeout(60000),
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'classify_product', arguments: { description } } }) });
    const b = await r.text(); const j = JSON.parse(b.startsWith('{') ? b : b.split('\n').find((l) => l.startsWith('data:')).slice(5)); const ms = Date.now() - t;
    const got = j.result?.structuredContent?.candidates?.[0]?.hts10 || '';
    if (j.error || j.result?.isError) bad.push(`"${description}": error ${JSON.stringify(j.error || j.result.content?.[0]?.text).slice(0, 160)}`);
    else if (!got.startsWith(want)) bad.push(`"${description}": first answer ${got}, expected ${want}`);
    else if (ms > MAX_MS) bad.push(`"${description}": ${ms} ms, over ${MAX_MS}`); else console.log('ok', got, ms + 'ms');
  } catch (e) { bad.push(`"${description}": ${e.message}`); }
}
if (bad.length) { console.error('CLASSIFY CANARY FAIL\n' + bad.join('\n')); process.exit(1); }
