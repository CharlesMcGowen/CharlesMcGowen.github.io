---
title: "I Backtested a Viral Fibonacci Entry on Crypto. Random Picks Did Better."
description: "A trading reel says to buy the 0.618 to 0.786 pullback. I tested it on nine months of crypto prices from Kraken: 8,882 simulated trades, about 30% won, and a loss before fees."
pubDate: 2026-12-21
tags: ["Python", "Notes"]
---

A trading reel came across my feed with a neat four-step recipe. Don't chase a rally. Wait for price to fall back to a Fibonacci "discount" zone, buy the bounce, and aim above the old high.

It looks great on a chart that has already happened. I wanted to know what happens when you take every setup, not just the pretty one, so I tested it on nine months of real cryptocurrency prices from the Kraken exchange. No stocks were involved.

It lost money on both chart sizes I tried. It lost before fees, and it did worse than buying randomly chosen cryptocurrencies at the same moments.

## The rule

<img src="/blog/backtesting-a-viral-fibonacci-entry/setup.svg" alt="Diagram of the setup: price climbs from a swing low to a swing high, falls back into the zone between 0.618 and 0.786, then a strong rising candle triggers the buy. The stop sits below the swing low and the target above the swing high." style="width:100%;height:auto;" />

The idea is called an "optimal trade entry," or OTE:

1. Find a strong climb from a swing low to a swing high.
2. Mark the zone where price has given back 61.8% to 78.6% of that climb.
3. Wait for price to drop into the zone and close with a strong rising candle.
4. Put the stop below the swing low and the target above the swing high.

The reel gives the 0.50, 0.618 and 0.786 levels. It doesn't say what counts as a strong climb or a strong candle, and code needs numbers. I picked mine before looking at any results:

- **Strong climb:** at least 5%, and at least four times the coin's recent average candle range.
- **Strong candle:** the body is at least half the candle, and it closes in the top third.
- **Stop:** 5% of the climb's height below the swing low.
- **Target:** 27% of the climb's height above the swing high.
- **Time limit:** sell after 100 candles if neither is hit.

The entry check comes down to a few lines:

```python
height = top - low
near, far, half = top - 0.618 * height, top - 0.786 * height, top - 0.50 * height

strong = close - open_ >= 0.5 * (high_ - low_) and high_ - close <= (high_ - low_) / 3
buy = strong and low_ <= near and far <= close < half
```

## Keeping the test honest

Backtests are easy to fool yourself with, so I fixed a few things up front:

- **Every active coin.** I used every dollar-priced coin on Kraken with at least $250,000 traded in the previous 24 hours, from January to September 2026. I left out stablecoins and regular currencies.
- **No peeking.** A swing high only counts once three later candles confirm it, and each buy happens at the next candle's first trade.
- **Real costs.** Each side pays a 0.8% fee plus 0.1% for the spread.
- **A luck check.** For every trade, I also bought a random active coin at the same moment with the same stop and target distances, and repeated that 100 times.
- **One run.** I wrote down the rules and the pass mark first, scored it once, and didn't tune anything afterward.

I also ran the code on made-up prices. It didn't find an edge in pure noise, and it did find one I planted.

## The result

| | 1-hour chart | 15-minute chart |
| --- | ---: | ---: |
| Trades | 2,746 | 6,136 |
| Won after costs | 31% | 29% |
| Average per trade, before costs | -0.65% | -0.31% |
| Average per trade, after costs | **-2.42%** | **-2.09%** |
| Random coins, after costs | -1.94% | -1.87% |
| Random runs the rule beat | 0 of 100 | 0 of 100 |

Cheaper fees would not have saved it. The average trade lost money before any costs, in all three quarters and on both charts.

## Why it looks so good in a video

Here is how the 1-hour trades ended:

| How it ended | Share of trades | Average after costs |
| --- | ---: | ---: |
| Hit the target | 21% | +12.5% |
| Hit the stop | 49% | -7.7% |
| Ran out of time | 30% | -4.3% |

About one trade in five really does look like the reel, with a 12% win at the end. That is the one you screenshot. Nearly half go straight through the "discount" to the stop, and nobody makes a video about those.

The wins are bigger than the losses, which is the "defined risk, clean target" pitch. They just don't happen often enough to pay for the rest.

## What this doesn't prove

- **It's my reading of the rule.** Someone else might define a strong climb or a strong candle differently. I didn't try other versions, because if you try enough settings on the same nine months, one of them will look good by luck.
- **It's one market and one period.** This was crypto on Kraken in 2026. It says nothing direct about stocks, forex, or other years. I tested stocks separately in [the follow-up](/blog/fibonacci-entry-on-stocks/).
- **I had used these months before**, to test other ideas. That matters more for a pass than a fail, but a pass would have needed fresh data.
- **A person might skip some setups.** That could help or hurt. If someone says it helps, ask for every trade they took and not just the winners.

If a strategy comes with a chart but no trade count, no fees, and no losing trades, the chart isn't evidence yet. Take every setup, charge the fees, and compare it with luck.

*This is a write-up of an experiment with simulated trades, not financial advice.*
