// External monitor for tradestats.dev. Runs on GitHub Actions (outside Cloudflare) every 5 minutes, makes five read-only checks and posts the
// result to https://tradestats.dev/status/report, which feeds https://tradestats.dev/status.
// It is a record of what was observed, not a promise of availability. The only secret is STATUS_TOKEN (a repository secret).
const BASE = process.env.BASE_URL ?? 'https://tradestats.dev';
const TOKEN = process.env.STATUS_TOKEN;
const UA = 'tradestats-monitor/1.0 (+https://github.com/washutrading/tradestats-monitor)';
const TIMEOUT_MS = 15000;

async function http(path, init = {}) {
  const t0 = performance.now();
  const res = await fetch(BASE + path, { ...init, headers: { 'user-agent': UA, ...(init.headers ?? {}) }, signal: AbortSignal.timeout(TIMEOUT_MS), redirect: 'manual' });
  const text = await res.text();
  return { res, text, ms: performance.now() - t0 };
}

// each check returns { ok, code, ms, extra? }; one retry after 3 s so a single dropped packet is not reported as a failure
const CHECKS = [
  ['home', async () => { const r = await http('/'); return { ok: r.res.status === 200 && /TradeStats/.test(r.text), code: r.res.status, ms: r.ms }; }],
  ['catalog', async () => {
    const r = await http('/api/v1/get_catalog');
    let j = null; try { j = JSON.parse(r.text); } catch { /* not JSON */ }
    const reporters = Array.isArray(j?.reporters) ? j.reporters : [];
    return { ok: r.res.status === 200 && reporters.length > 0, code: r.res.status, ms: r.ms, catalog: reporters.map((x) => ({ code: x.code, latest_month: x.latest_month })) };
  }],
  ['mcp', async () => {
    const body = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'tradestats-monitor', version: '1' } } });
    const r = await http('/mcp', { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' }, body });
    return { ok: r.res.status === 200 && /serverInfo/.test(r.text), code: r.res.status, ms: r.ms };
  }],
  ['data', async () => {
    const r = await http('/api/v1/get_item_summary?reporter=JP&flow=import&code=850760');
    let j = null; try { j = JSON.parse(r.text); } catch { /* not JSON */ }
    return { ok: r.res.status === 200 && j && !j.error, code: r.res.status, ms: r.ms };
  }],
  ['pages', async () => { const r = await http('/en/compare/'); return { ok: r.res.status === 200 && r.text.length > 1000, code: r.res.status, ms: r.ms }; }],
];

async function run(name, fn) {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const r = await fn();
      if (r.ok || attempt === 1) return { name, ...r };
    } catch (e) {
      if (attempt === 1) return { name, ok: false, code: null, ms: TIMEOUT_MS, error: String(e?.message ?? e).slice(0, 80) };
    }
    await new Promise((r) => setTimeout(r, 3000));
  }
}

const results = await Promise.all(CHECKS.map(([name, fn]) => run(name, fn)));
const catalog = results.find((r) => r.name === 'catalog')?.catalog ?? [];
const payload = { ts: new Date().toISOString(), checks: results.map(({ name, ok, ms, code }) => ({ name, ok: Boolean(ok), ms: Math.round(ms), code })), catalog };
console.log(JSON.stringify(payload));

if (!TOKEN) { console.error('STATUS_TOKEN is not set'); process.exit(1); }
const res = await fetch(`${BASE}/status/report`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-status-token': TOKEN, 'user-agent': UA }, body: JSON.stringify(payload), signal: AbortSignal.timeout(TIMEOUT_MS) });
console.log('report', res.status);
if (!res.ok) process.exit(1);
