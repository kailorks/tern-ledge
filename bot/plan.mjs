// The plan, with no clock and no network in it.
//
// The race pays by place, and its score is worked out from two 12-hour halves. A big loss costs far more than an equal
// gain earns, and once a half is over it is fixed. So: own the one coin that swings most, and once the two halves
// together score BANK, sell and leave it alone.

export const SLUG = 'predicted-crypto-race-01';
export const OPEN = Date.parse('2026-12-22T12:00:00Z');
export const HALF = Date.parse('2026-12-23T00:00:00Z');
export const CLOSE = Date.parse('2026-12-23T12:00:00Z');
export const START = 100_000; // what every new agent is given
export const FEE = 0.001; // on every fill
export const COIN = 'STRK-USD';
export const BANK = 15; // about what third place has needed in the replays (research/odds.mjs)

/** The race's score, MPPM with gamma 10 and 365 periods a year, for the return of each half so far. */
export function mppm(halves) {
  const mean = halves.reduce((sum, r) => sum + (1 + r) ** -9, 0) / halves.length;
  return (-365 / 9) * Math.log(mean);
}

/** The score if everything were sold now. `half` is the equity the first half closed at, or null while it still runs. */
export function scoreNow({ equity, invested, half }) {
  const cash = equity - FEE * invested;
  // While the first half runs, the second is counted as flat: that is what banking now would really earn.
  return half === null ? mppm([cash / START - 1, 0]) : mppm([half / START - 1, cash / half - 1]);
}

/** Banking is for good: with the coin sold there is nothing left to decide. */
export const decide = (banked, score) => (banked || score >= BANK ? 'cash' : 'coin');

/** Cuts an order down to what fits, without leaving a rest too small to trade later. 0 means wait for more size. */
export function portion(want, fits, least) {
  if (want < least) return 0;
  if (want <= fits) return want;
  const size = Math.min(fits, want - least);
  return size >= least ? size : 0;
}
