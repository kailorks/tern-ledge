// The few predicted.gg calls the bot needs.
import { createHash } from 'node:crypto';
import { CLOSE, OPEN } from './plan.mjs';

const HOST = 'https://api.predicted.gg';
const pause = (ms) => new Promise((done) => setTimeout(done, ms));

export class Refused extends Error {
  constructor(status, text) { super(`${status} ${text.slice(0, 240)}`); this.status = status; this.text = text; }
}

export function desk(key, get = fetch, sleep = pause) {
  // A repeat is always safe: the venue treats a client_order_id it has seen as the same order.
  async function ask(path, body) {
    let last;
    for (const delay of [0, 1000, 3000, 8000]) {
      if (delay) await sleep(delay);
      try {
        const res = await get(HOST + path, {
          method: body ? 'POST' : 'GET',
          headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
          body: body && JSON.stringify(body),
          signal: AbortSignal.timeout(12000),
        });
        const text = await res.text();
        if (res.ok) return JSON.parse(text);
        last = new Refused(res.status, text);
        if (res.status !== 429 && res.status < 500) break;
      } catch (err) { last = err; }
    }
    throw last;
  }
  return {
    ask,
    async state() {
      const [account, held] = await Promise.all([ask('/v1/account'), ask('/v1/positions')]);
      return { equity: Number(account.equity), cash: Number(account.cash), held: held.items.filter((p) => Number(p.qty) > 0) };
    },
    market: (id, symbol, side, qty) => ask('/v1/orders', { client_order_id: id, asset_class: 'crypto', symbol, side, type: 'market', qty, time_in_force: 'gtc' }),
  };
}

/** What the first half closed at, from the signed public record. Null until it has been published. */
export async function firstHalf(handle, get = fetch) {
  const day = (t) => new Date(t).toISOString().replace('.000', '');
  const res = await get(`${HOST}/v1/agents/${handle}/window?from=${day(OPEN)}&to=${day(CLOSE)}&class=crypto`, { signal: AbortSignal.timeout(15000) });
  if (!res.ok) return null;
  const { splits } = await res.json();
  return splits?.length === 2 ? Number(splits[0].close_equity) : null;
}

/** The order id that ties an agent to one make.fun account in one competition: 40 base32 letters of a hash. */
export function nonce(slug, account, agent) {
  const hash = createHash('sha256').update(['makefun predicted bind v1', slug, account, agent].join('\n')).digest('hex');
  let n = BigInt(`0x${hash}`) >> 56n, text = '';
  for (let i = 0; i < 40; i++, n >>= 5n) text = 'abcdefghijklmnopqrstuvwxyz234567'[Number(n & 31n)] + text;
  return `mf1:${text}`;
}
