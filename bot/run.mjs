// node bot/run.mjs <private folder> <first 8 hex of the entered commit>
// The private folder holds agent.json (with the key) and the bot's memory. It never goes in the repository.
import { appendFileSync, existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { COIN, CLOSE, HALF } from './plan.mjs';
import { quote } from './kraken.mjs';
import { desk, firstHalf } from './predicted.mjs';
import { turn } from './turn.mjs';

const [folder, commit8] = process.argv.slice(2);
if (!/^[0-9a-f]{8}$/.test(commit8 ?? '')) throw new Error('usage: run.mjs <private folder> <commit8>');
await new Promise((ok, no) => createServer().on('error', () => no(new Error('already running'))).listen(47831, '127.0.0.1', ok));

const path = (name) => `${folder}/${name}`;
const load = (name, other) => (existsSync(path(name)) ? JSON.parse(readFileSync(path(name), 'utf8')) : other);
const note = (text) => { const line = `${new Date().toISOString()} ${text}`; console.log(line); appendFileSync(path('bot.log'), `${line}\n`); };
const rest = (ms) => new Promise((done) => setTimeout(done, ms));

const agent = load('agent.json');
const memory = { count: 0, banked: false, half: null, ...load('memory.json', {}) };
memory.save = () => { writeFileSync(path('memory.new'), JSON.stringify({ count: memory.count, banked: memory.banked, half: memory.half })); renameSync(path('memory.new'), path('memory.json')); };
const venue = desk(agent.api_key);
const rules = await venue.ask(`/v1/instruments/${COIN}`).then((r) => r.instrument ?? r);
let signed = false, spoke = 0;

/** The first half's close: our own last reading at once, then the venue's signed figure when it comes out. */
async function half(equity) {
  if (Date.now() < HALF) return null;
  if (!memory.half) { memory.half = equity; memory.save(); note(`first half over at ${equity.toFixed(0)}`); }
  if (!signed && Date.now() > HALF + 17 * 60e3) {
    const figure = await firstHalf(agent.handle).catch(() => null);
    if (figure) { memory.half = figure; memory.save(); signed = true; note(`first half signed at ${figure.toFixed(0)}`); }
  }
  return memory.half;
}

note(`up: ${COIN}, order ${memory.count + 1} next, ${memory.banked ? 'banked' : 'not banked'}`);
let equity = Number((await venue.ask('/v1/account')).equity);
while (Date.now() < CLOSE) {
  let wait = 10e3;
  try {
    const t = await turn({ venue, look: quote, rules, memory, half: await half(equity), tag: `mf1.${commit8}`, note });
    equity = t.equity;
    if (t.traded || t.waiting) wait = 1050; // a key may send 60 orders a minute
    if (Date.now() - spoke > (t.traded ? 60e3 : 300e3)) { spoke = Date.now(); note(`${t.want} | equity ${t.equity.toFixed(0)}, in the coin ${t.invested.toFixed(0)}, score if sold now ${t.score.toFixed(2)}, orders ${memory.count}`); }
  } catch (err) { note(`trouble: ${err.message}`); }
  await rest(wait);
}
note(`race over at ${equity.toFixed(0)}`);
process.exit(0);
