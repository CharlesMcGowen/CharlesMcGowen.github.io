---
title: "The Fibonacci Entry Made Money on Stocks. So Did Picking at Random."
description: "I ran the same viral Fibonacci rule on S&P 500 stocks: 18,447 simulated trades, a profit on both charts, and almost the same profit from random picks."
pubDate: 2026-12-22
tags: ["Python", "Notes"]
---

<figure class="wsp-fig">
  <img src="/blog/fibonacci-entry-on-stocks/hero_fibonacci_dice.jpg" alt="Editorial illustration of a brushed-brass golden spiral curve and two tumbling ivory dice converging onto the same ascending slate-teal and mint architectural terraces." />
</figure>

In the [last post](/blog/backtesting-a-viral-fibonacci-entry/) I tested a trading reel's Fibonacci pullback rule on crypto. It lost money, even before fees. That says nothing about stocks, so I ran the same rule on the S&P 500.

This time it made money. On the daily chart, the average trade gained 2.09% after costs. If I had stopped there, I could have written a very different post.

Then I looked at what random stocks did.

## Same rule, different market

The rule didn't change. Wait for a strong climb, let price give back 61.8% to 78.6% of it, and buy when a strong rising candle closes in that zone. The stop goes below the start of the climb, and the target goes above its top. Every number is the one I used for crypto.

What did change is the setting:

- **Stocks:** 606 companies that are in the S&P 500 now or were at some point since 2006. Each one only counts for the dates it was in the index.
- **Prices:** daily candles from 2006 to December 2026, and 1-hour candles from January 2024.
- **Costs:** no commission, plus 0.05% for the spread on each side.
- **Random picks:** for every trade, a random stock bought at the same moment, with the same stop and target distances, repeated 100 times.

I also raised the bar before running it. Stocks mostly went up over these years, so making money isn't enough to pass. The rule had to clearly beat the random picks too.

## The result

| | Daily chart | 1-hour chart |
| --- | ---: | ---: |
| Trades | 10,063 | 8,384 |
| Won after costs | 45% | 40% |
| Average per trade, after costs | **+2.09%** | **+0.23%** |
| Random stocks, after costs | +1.97% | +0.25% |
| What the rule added | +0.12% | -0.02% |
| Random runs the rule beat | 88 of 100 | 31 of 100 |

On the 1-hour chart, random picks did slightly better than the rule. On the daily chart, the rule came out 0.12% per trade ahead. That is too small to tell apart from luck, and it missed the pass mark of beating at least 97.5% of the random runs.

Here is the daily chart split into periods:

| Period | Rule | Random stocks |
| --- | ---: | ---: |
| 2006 to 2010 | +2.09% | +1.93% |
| 2011 to 2015 | +2.13% | +2.16% |
| 2016 to 2020 | +3.62% | +3.17% |
| 2021 to 2026 | +1.05% | +1.07% |

The two columns rise and fall together. The rule was ahead in two periods and slightly behind in the other two. Most of what looks like skill is just the market going up.

## The trap

This is a more convincing way to be fooled than a strategy that loses. The daily backtest is green, it has thousands of trades, and it was profitable in all four periods. All of that is true, and none of it shows that the Fibonacci zone did anything.

"Did it make money?" is the wrong first question in a rising market. The better one is "Did it make more than doing the same thing without the signal?"

## Checking the data made it look worse

I ran this twice. The first run used only today's S&P 500 companies, with light checks on the prices. The daily rule beat 97 of 100 random runs, which looked like a near miss.

That bothered me, so I went back over the data without touching the rule. Here is what turned up:

- **Reused tickers.** Older hourly prices for `BNY` were for something trading around $10, not the bank that uses the ticker now at around $140. Joined together, they looked like a 13-fold jump that never happened. `DOC` had a quieter version of the same problem. I had already removed both before the first run.
- **Impossible spikes.** An hourly price can't be higher than the high of the whole day. I checked every hourly candle against its daily one, and 2,011 of about 2.6 million fell outside the day's range. Most were tiny, but 57 were off by more than 3%, and the worst by 29%. I pulled those back to the day's range.
- **Missing dividends.** The hourly prices left them out, so I added them.
- **Missing companies.** Using today's list quietly skips the companies that shrank and got dropped. I added 103 former members that still have prices, and checked their names, because 31 old tickers now belong to someone else entirely.

Then I scored the same rule once more. The daily result slid from 97 of 100 to 88 of 100, and the 1-hour result from 52 to 31. On the daily chart, the missing companies mattered most. The rule was about 0.17% per trade ahead of random picks without them, and 0.12% ahead with them.

Some of that movement is chance. But every fix I could make moved the result away from the near miss, not toward it.

## What this doesn't prove

- **The profits are still too high.** Companies that were bought out or went bankrupt mostly have no free price history. In 2007 I could only get prices for about 60% of the index, rising to 99% in 2026. The random picks get the same boost, so I trust the comparison more than the profit.
- **Older daily prices have only one source.** I could compare daily with hourly prices only from 2024 on. As a rough check, leaving out trades that were open during a one-day move of more than 40% barely changed the daily result.
- **The second run isn't new evidence.** It uses the same years as the first. It fixes the data but doesn't test the rule on anything fresh.
- **A tiny edge is still possible.** This can't rule one out. It just isn't strong enough to claim.
- **It's my reading of the rule.** The reel doesn't define a strong climb or a strong candle, so I had to. I didn't try other versions after seeing the results.
- **The 1-hour history is short,** at just under three years.

So across both tests, the rule lost money on crypto and added nothing clear on stocks. Before you trust a green backtest, check its prices, ask which companies are missing, and make it race a random one.

*This is a write-up of an experiment with simulated trades, not financial advice.*


<style>
  .wsp-fig {
    margin: 1.4rem 0;
    background: var(--bg-card);
    border: 1px solid var(--border);
    border-radius: var(--radius);
    padding: .75rem;
  }
  .wsp-fig img {
    display: block;
    width: 100%;
    height: auto;
    border-radius: 6px;
  }
</style>
