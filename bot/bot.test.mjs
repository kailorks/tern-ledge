// node --test bot/bot.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BANK, START, decide, mppm, portion, scoreNow } from './plan.mjs';
import { nonce } from './predicted.mjs';
import { turn } from './turn.mjs';

function pretend({ price = 0.05, size = 40000, cap = Infinity } = {}) {
  const w = { price, cash: START, qty: 0, ids: [], refusals: 0, memory: { count: 0, banked: false, save() {} }, half: null, notes: [] };
  const equity = () => w.cash + w.qty * w.price;
  const venue = {
    state: async () => ({ equity: equity(), cash: w.cash, held: w.qty > 1e-6 ? [{ symbol: 'STRK-USD', qty: String(w.qty), market_value: String(w.qty * w.price) }] : [] }),
    market: async (id, symbol, side, text) => {
      const q = Number(text), sign = side === 'buy' ? 1 : -1;
      assert.ok(!w.ids.includes(id)); w.ids.push(id);
      if (q > cap) { w.refusals++; throw Object.assign(new Error('422'), { status: 422, text: `{"max_qty":"${cap}"}` }); }
      assert.ok(q >= 200 && q * w.price < 0.25 * equity());
      w.qty += sign * q; w.cash -= sign * q * w.price + 0.001 * q * w.price;
      assert.ok(w.cash >= 0 && w.qty > -1e-3);
    },
  };
  w.go = async (n = 300) => { let t; for (let i = 0; i < n; i++) { t = await turn({ venue, look: async () => ({ bid: { price: w.price, size }, ask: { price: w.price, size } }), rules: { min_qty: '200' }, memory: w.memory, half: w.half, tag: 'mf1.0123abcd', note: (s) => w.notes.push(s) }); if (!t.traded && !t.waiting) break; } return t; };
  w.equity = equity;
  return w;
}

test('the score is the rules formula', () => {
  assert.equal(mppm([0, 0]), -0);
  assert.ok(Math.abs(mppm([0.0807801]) - 365 * Math.log(1.0807801)) < 1e-9);
  assert.ok(mppm([0.1, -0.1]) < 0, 'an equal gain and loss must score below cash');
  assert.ok(mppm([0, 10]) < 28.2, 'one flat half caps the score');
});

test('buys the coin with nearly all the cash, in numbered orders', async () => {
  const w = pretend();
  await w.go();
  assert.ok(w.cash / w.equity() < 0.01);
  assert.deepEqual(w.ids, w.ids.map((_, i) => `mf1.0123abcd.${i + 1}`));
});

test('holds through a fall, banks a big gain, and never goes back in', async () => {
  const w = pretend();
  await w.go();
  w.price *= 0.8; await w.go();
  assert.ok(w.qty > 0);
  w.price *= 1.5; await w.go();
  assert.ok(w.qty < 1e-3, `still holds ${w.qty}`);
  const n = w.ids.length;
  w.price *= 0.5; await w.go();
  assert.equal(w.ids.length, n);
});

test('a loss in the first half is not forgotten', () => {
  const at = (half) => scoreNow({ equity: 125000, invested: 0, half });
  assert.ok(at(90000) < at(100000) && at(100000) < at(112000));
  assert.equal(decide(false, BANK - 0.01), 'coin');
  assert.equal(decide(true, -50), 'cash');
});

test('learns the size limit from a refusal', async () => {
  const w = pretend({ cap: 9000 });
  await w.go(900);
  assert.ok(w.cash / w.equity() < 0.01);
  assert.ok(w.refusals <= w.ids.length / 2 + 1);
});

test('orders never leave a rest too small to sell', () => {
  assert.equal(portion(1100, 1000, 200), 900);
  assert.equal(portion(150, 1000, 200), 0);
  assert.equal(portion(500, 1000, 200), 500);
});

test('the bind nonce has the right shape', () => assert.match(nonce('a', 'b', 'c'), /^mf1:[a-z2-7]{40}$/));

test('a limit below the smallest order does not stall it', async () => {
  const w = pretend({ cap: 100 });
  const t = await w.go(3);
  assert.equal(w.ids.length, 3);
  assert.equal(t.waiting, true);
  assert.equal(w.memory.cap, undefined);
});
