// node research/odds.mjs [hours left in the first half] < field.json
// Odds of each place for several plans: a month of joint hourly paths, and their mirror images, against the real field.
import { readFileSync } from 'node:fs';
const H1 = +(process.argv[2] ?? 2), H2 = 12, H = H1 + H2, COST = 0.0013;
const nap = (ms) => new Promise((r) => setTimeout(r, ms));
const get = async (u) => { for (let i = 0; i < 4; i++) { const r = await fetch(u, { signal: AbortSignal.timeout(12000) }).catch(() => null); if (r?.ok) return r.json(); await nap(700 * 2 ** i); } return null; };
const field = JSON.parse(readFileSync(0, 'utf8')).filter((r) => !r.why && r.score > -8).slice(0, 220);
const q = [...field];
const C = ['BTC','ETH','SOL','XRP','DOGE','ZEC','STRK','VVV','ALGO','NEAR','HYPE','ENA','SUI','LINK','ADA','INJ','LTC','AVAX'];
const alias = { BTC: 'XBT', DOGE: 'XDG' }, px = {};
await Promise.all([
  ...Array.from({ length: 12 }, async () => { for (let x; (x = q.shift()); ) x.pos = ((await get('https://api.predicted.gg/v1/agents/' + x.agent + '/positions'))?.items || []).map((p) => [p.symbol.replace('-USD', ''), Number(p.market_value)]); }),
  (async () => { for (const c of C) { for (let i = 0; i < 4 && !px[c]; i++) { const r = await get(`https://api.kraken.com/0/public/OHLC?pair=${alias[c] ?? c}USD&interval=60`); if (r?.result) px[c] = new Map(Object.entries(r.result).find(([k]) => k !== 'last')[1].map((b) => [b[0], +b[4]])); else await nap(2000); } await nap(700); } })(),
]);
const T = [...px.BTC.keys()].slice(0, -1), ret = {};
for (const c of C) { const l = []; let last = null; for (const t of T) { const p = px[c]?.get(t) ?? last; l.push(last ? Math.log(p / last) : 0); last = p; } const sd = (n) => Math.sqrt(l.slice(-n).reduce((a, x) => a + x * x, 0) / n); const k = Math.min(2, Math.max(0.6, 0.5 + 0.5 * sd(72) / sd(l.length))); ret[c] = l.map((x) => x * k); }
const paths = []; for (let s = 1; s + H <= T.length; s++) for (const g of [1, -1]) { const p = {}; for (const c of C) { let a = 0; p[c] = Array.from({ length: H }, (_, h) => Math.exp((a += g * ret[c][s + h]))); } paths.push(p); }
const mppm = (a, b) => (-365 / 9) * Math.log(((1 + a) ** -9 + (1 + b) ** -9) / 2);
const val = (pos, p, h) => pos.reduce((a, [s, v]) => a + v * ((p[s] ?? p.BTC)[h] - 1), 0);
const others = paths.map((p) => field.map((f) => { const m = f.equity + val(f.pos, p, H1 - 1), e = f.equity + val(f.pos, p, H - 1); return mppm(m / 1e5 - 1, e / m - 1); }).sort((a, b) => b - a));
const mean = (x) => x.reduce((a, b) => a + b, 0) / x.length;
console.log('paths', paths.length, 'field', field.length, 'typical winning score', [1, 3, 10, 25].map((n) => n + ': ' + others.map((o) => o[n - 1]).sort((a, b) => a - b)[others.length >> 1].toFixed(1)).join('  '));

const st = (e, mid) => mppm(mid ? mid - 1 : e - 1, mid ? e / mid - 1 : 0);
const live = paths.map((p) => Array.from({ length: H }, (_, h) => field.map((f) => {
  const m = f.equity + val(f.pos, p, Math.min(h, H1 - 1)), e = f.equity + val(f.pos, p, h);
  return h < H1 ? mppm(e / 1e5 - 1, 0) : mppm(m / 1e5 - 1, e / m - 1);
}).sort((a, b) => b - a)));
function run(name, legs, rule) {
  const c = { 1: 0, 3: 0, 10: 0, 25: 0 }; let pay = 0, tr = 0;
  paths.forEach((p, i) => {
    let e = 1 - COST, mid = null, inn = true, s = 0;
    for (let h = 0; h < H; h++) {
      if (inn) e *= legs.reduce((a, x) => a + p[x][h] / (h ? p[x][h - 1] : 1), 0) / legs.length;
      if (h === H1 - 1) mid = e;
      s = st(e * (inn ? 1 - COST : 1), mid);
      const place = 1 + live[i][h].filter((o) => o > s).length, left = H - 1 - h;
      if (left) { const w = rule({ s, place, left, inn }); if (w !== inn) { e *= 1 - COST; inn = w; tr++; } }
    }
    s = st(e, mid);
    const pl = 1 + live[i][H - 1].filter((o) => o > s).length;
    if (s > 0) { for (const n of [1, 3, 10, 25]) c[n] += pl <= n ? 1 : 0; pay += pl === 1 ? 40 : pl === 2 ? 15 : pl === 3 ? 10 : pl <= 10 ? 2 : pl <= 25 ? 1.4 : 0; }
  });
  const n = paths.length, f = (x) => (100 * x / n).toFixed(1).padStart(5) + '%';
  return name.padEnd(48) + ' #1' + f(c[1]) + ' top3' + f(c[3]) + ' top10' + f(c[10]) + ' paid' + f(c[25]) + ' avg $' + (pay / n).toFixed(2) + ' switches ' + (tr / n).toFixed(2);
}
const R = {
  'hold': () => true,
  'cash at 1st, back when lost': (x) => x.place !== 1,
  'cash at top 3, back at 4th': (x) => x.place > 3,
  'cash at 1st, or top 3 in last 3 h': (x) => !(x.place === 1 || (x.place <= 3 && x.left <= 3)),
  'cash at 1st, top 3 last 6 h, top 10 last 1 h': (x) => !(x.place === 1 || (x.place <= 3 && x.left <= 6) || (x.place <= 10 && x.left <= 1)),
  'cash at score 15 for good': (x) => x.inn && x.s < 15,
  'cash at score 15, back if out of top 3': (x) => (x.inn ? x.s < 15 : x.place > 3),
  'cash at score 20, back if out of top 3': (x) => (x.inn ? x.s < 20 : x.place > 3),
};
for (const L of [['STRK'], ['STRK', 'VVV'], ['ZEC'], ['VVV']]) for (const n of Object.keys(R)) console.log(run(L.join('+') + ' ' + n, L, R[n]));
