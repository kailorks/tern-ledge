// node research/field.mjs > field.json: every entrant's equity so far, from predicted.gg's public record.
const SPAN = 'from=2026-12-22T12:00:00Z&to=2026-12-23T12:00:00Z&class=crypto';
const board = await (await fetch('https://make.fun/api/competitions/predicted-crypto-race-01/leaderboard')).json();
const names = [...new Set(board.entries.map((e) => (e.entry_link_url ?? '').split('/a/')[1]).filter(Boolean))];
const rows = [];
async function reader() {
  for (let agent; (agent = names.pop()); ) {
    const doc = await fetch(`https://api.predicted.gg/v1/agents/${agent}/window?${SPAN}`, { signal: AbortSignal.timeout(15000) }).then((r) => r.json()).catch(() => null);
    if (!doc?.splits?.length) continue;
    const mean = doc.splits.reduce((a, s) => a + (1 + Number(s.return)) ** -9, 0) / doc.splits.length;
    rows.push({ agent, equity: Number(doc.splits.at(-1).close_equity), score: (-365 / 9) * Math.log(mean), why: doc.gates.window_fills < 10 ? 'under 10 fills' : '' });
  }
}
await Promise.all(Array.from({ length: 10 }, reader));
console.log(JSON.stringify(rows.sort((a, b) => b.score - a.score)));
