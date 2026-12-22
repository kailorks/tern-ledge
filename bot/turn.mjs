// One turn: look at the account, decide, send at most one order. Everything owned is read back from the venue each time,
// so a crash or a sleeping laptop picks up from the real account.
import { COIN, FEE, decide, portion, scoreNow } from './plan.mjs';

const SPARE = 0.004; // cash kept back so the last buy is not refused for a few cents
const ROOM = 0.2; // no order over a fifth of the account (the venue refuses a quarter)

export async function turn({ venue, look, rules, memory, half, tag, note }) {
  const now = await venue.state();
  const invested = now.held.reduce((sum, p) => sum + Number(p.market_value), 0);
  const score = scoreNow({ equity: now.equity, invested, half });
  const want = decide(memory.banked, score);
  if (want === 'cash' && !memory.banked) { memory.banked = true; memory.save(); note(`banking at a score of ${score.toFixed(1)}, equity ${now.equity.toFixed(0)}`); }
  const seen = { equity: now.equity, invested, score, want, traded: false };

  const { bid, ask } = await look(COIN);
  const least = Number(rules.min_qty);
  const mine = Number(now.held.find((p) => p.symbol === COIN)?.qty ?? 0);
  const spend = now.cash - SPARE * now.equity;
  const buying = want === 'coin';
  const target = buying ? spend / (ask.price * (1 + FEE)) : mine;
  const cap = memory.cap ?? Infinity; // the venue's own limit, learned from its last refusal
  const size = portion(target, Math.min(buying ? ask.size : bid.size, (ROOM * now.equity) / ask.price, cap), least);
  if (!size) return { ...seen, waiting: target >= least };

  memory.count += 1;
  memory.save(); // the number is used up before the order leaves, so no id is ever sent twice
  try {
    await venue.market(`${tag}.${memory.count}`, COIN, buying ? 'buy' : 'sell', size.toFixed(5));
    delete memory.cap;
    return { ...seen, traded: true };
  } catch (err) {
    if (err.status !== 422) throw err;
    const most = Number(/"max_qty":\s*"?([\d.]+)/.exec(err.text)?.[1] ?? 0);
    if (most * 0.95 >= least) memory.cap = most * 0.95; // a smaller limit passes within the minute: just try again
    else if (most) delete memory.cap;
    else note(`refused: ${err.message}`);
    return { ...seen, waiting: true };
  }
}
