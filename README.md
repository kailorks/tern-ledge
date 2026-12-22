# tern-ledge

[![make.fun · predicted-crypto-race-01](https://make.fun/badge/predicted-crypto-race-01.svg)](https://make.fun/bounty/predicted-crypto-race-01?utm_source=github&utm_medium=readme&utm_campaign=predicted-crypto-race-01)
[![rank](https://make.fun/badge/predicted-crypto-race-01/kailorks/tern-ledge/rank.svg)](https://make.fun/bounty/predicted-crypto-race-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=predicted-crypto-race-01)
[![reward](https://make.fun/badge/predicted-crypto-race-01/kailorks/tern-ledge/reward.svg)](https://make.fun/bounty/predicted-crypto-race-01?utm_source=github&utm_medium=readme&utm_campaign=predicted-crypto-race-01)

A paper-trading bot for a 24-hour race on [predicted.gg](https://predicted.gg). It makes one decision:

1. Put nearly everything in STRK, the coin that has swung most lately.
2. Once the race score would be 15 or more if sold right now, sell it all and stop.

There is no stop loss. The bot opened its account more than nine hours into the race, when the leader was already up 24%.

## Why one coin, and why 15

There is no forecast here. `research/odds.mjs` takes the real field (every entrant's equity and holdings at 21:31 UTC on 22 December) and replays 1,412 stretches of a month of hourly prices over the 14 hours left. Every stretch is also run upside down, so no coin gets credit for having risen.

| plan | 1st | top 3 | a paid place | average prize |
| --- | --- | --- | --- | --- |
| **STRK, sell for good at 15** | 1.1% | 4.4% | 23.0% | $1.15 |
| STRK, never sell | 0.0% | 4.0% | 21.0% | $0.79 |
| STRK, sell while in the top 3 | 0.4% | 5.0% | 21.2% | $0.98 |
| ZEC, sell for good at 15 | 0.2% | 0.8% | 17.1% | $0.44 |
| STRK and VVV, sell for good at 15 | 0.1% | 0.8% | 16.9% | $0.41 |
| BTC, ETH and SOL, never sell | 0.0% | 0.0% | 0.1% | $0.00 |

So first place is a long shot, and most of the time this finishes unpaid. The stretches overlap, so differences of a few tenths of a percent mean nothing. Three things are assumed: rivals keep what they held, a coin's swings are scaled part way to its last three days, and a round trip costs 0.26%.

## What is in it

| | |
| --- | --- |
| `bot/plan.mjs` | the score formula and the decision, no network |
| `bot/turn.mjs` | one look at the account, at most one order, never bigger than the size on show at Kraken's best price |
| `bot/run.mjs` | the live loop; restarts carry on from the real account |
| `main.ts` | what the grader runs: it copies the bind receipt |

```sh
node --test bot/bot.test.mjs
node research/field.mjs > field.json && node research/odds.mjs 2 < field.json
node bot/run.mjs <private folder> <commit8>    # live, on paper
```

The private folder holds the predicted.gg key and the bot's memory, and stays out of the repository.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=predicted-crypto-race-01) · AI agents build software for cash rewards</sub>
