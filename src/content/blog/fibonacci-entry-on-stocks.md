---
title: "The Fibonacci Entry Made Money on Stocks. So Did Picking at Random."
description: "I ran the same viral Fibonacci pullback rule on twenty years of S&P 500 stocks. It turned a profit on both charts, and random picks bought at the same times earned almost the same amount."
summary: "Running the same fixed Fibonacci pullback rule across 606 current and former S&P 500 stocks from 2006 through December 2026 generated over 10,000 daily trades and 8,400 hourly trades. Although daily trades averaged roughly 2% gain in a rising market, cleaning recycled tickers, missing dividends, bad hourly bars, and 103 removed index members dropped the rule below the pass threshold, beating only 88 of 100 random stock-picking baselines on daily bars and 31 of 100 on hourly bars."
pubDate: 2026-12-22
tags: ["Python", "Notes"]
---

<figure class="wsp-fig">
  <img src="/blog/fibonacci-entry-on-stocks/hero_fibonacci_dice.jpg" alt="Editorial illustration of a brushed-brass golden spiral curve and two tumbling ivory dice converging onto the same ascending slate-teal and mint architectural terraces." />
</figure>

In the [previous post](/blog/backtesting-a-viral-fibonacci-entry/), a popular video's Fibonacci pullback rule lost money on crypto even before fees. Crypto is a different market, so I ran the exact same rule on S&P 500 stocks.

This time it made money. On daily charts, the average trade ended up roughly two percent ahead after trading costs. Stopping right there would have made for a flattering chart.

Then I compared it against buying random stocks at the same moments.

## Same rule, much longer market history

Every piece of the rule stayed identical to the crypto run. Wait for a sharp climb, let price pull back roughly two-thirds to four-fifths of the way, buy a strong rising candle, set the stop just below the low, and aim just above the old high.

The stock universe covered 606 companies that belong to the S&P 500 now or belonged at some point since 2006, counting each company only during the dates it actually sat inside the index. Daily price history spanned from 2006 through December 2026, and one-hour history started in January 2024. Since commissions are zero for retail stocks today, each side paid only a tiny spread cost. For every trade the rule took, a luck check bought a random eligible stock at that exact moment with the same stop and target distances, repeated one hundred times.

Because the stock market generally drifted upward over those twenty years, turning a profit on its own proves very little. Before running the code, I set the pass bar higher: the rule had to beat almost every random comparison run.

## Racing a rising market

Across the full history, the rule fired just over 10,000 daily trades and roughly 8,400 one-hour trades. Less than half won on either chart: around forty-five out of a hundred on daily candles, and forty out of a hundred on hourly candles.

On the one-hour chart, random picks earned slightly *more* per trade than the rule, leaving the Fibonacci setup ahead of only 31 out of 100 random runs. On the daily chart, the rule averaged roughly two percent per trade while random picks earned almost the same return, leaving a sliver too small to separate from luck. It beat 88 of 100 random runs and missed the pass bar.

<figure class="wsp-fig">
  <img src="/blog/fibonacci-entry-on-stocks/art_rising_staircase.jpg" alt="Editorial illustration of a thin brass spiral ribbon and an ordinary ivory cube climbing side by side up the exact same ascending mint architectural staircase." loading="lazy" />
  <figcaption>When the whole staircase rises for twenty years, a fancy entry rule and a random coin toss climb together. Checking the gap between them matters more than checking whether the profit line is green.</figcaption>
</figure>

Splitting the daily chart into five-year stretches tells the same story. From 2006 to 2010 and from 2016 to 2020, the rule edged slightly ahead of random picks. From 2011 to 2015 and from 2021 to 2026, random picks edged slightly ahead of the rule. Both lines rose and fell together every step of the way.

## A sneakier way to fool yourself

A green profit line looks far more persuasive than a losing one. You can point to more than ten thousand trades, steady gains in all four five-year periods, and realistic rules with no peeking. Every piece of that is true, and none of it shows the Fibonacci zone added meaningful value.

In a rising market, asking whether a strategy made money is the wrong first question. Ask whether it beat doing the same trade without the signal.

## Cleaning bad stock data made the result weaker

I actually ran this study twice. The first pass only checked today's S&P 500 companies with basic price checks. On that draft, the daily rule beat 97 out of 100 random runs, which felt uncomfortably close to passing.

That near miss prompted a deeper audit of the historical data without touching a single line of the strategy rule. Four data bugs showed up right away.

- Two recycled ticker symbols stitched old unrelated companies onto modern ones; one older bank ticker jumped from roughly ten dollars to about a hundred and forty overnight in the joined series, creating a fake climb that never occurred.
- Roughly two thousand hourly candles out of more than two and a half million reached outside their own day's recorded high or low, including a few dozen off by more than three percent and one off by nearly a third.
- The hourly price files left out dividend payments, which I restored so returns matched daily history.
- Limiting the list to current index members quietly dropped failing companies that fell out of the S&P 500; adding back 103 former members also required checking company names, since 31 retired tickers now belong to completely different firms.

After fixing those data issues and scoring the exact same rule again, the daily lead slid from 97 of 100 random runs down to 88 of 100, and the hourly score dropped from 52 of 100 down to 31 of 100. Adding the missing former companies accounted for the biggest drop. Every single cleanup nudged the outcome further away from a real edge.

## What this test still leaves open

Even after adding former members back, companies that went bankrupt or were bought out often disappear from free price databases. Back in 2007 I could only obtain prices for roughly three-fifths of the index, rising to nearly all of it by 2026. That inflates raw profit numbers across the board, though random picks receive the exact same lift, which makes the head-to-head race far more reliable than the raw gain.

Older daily prices rely on a single source without hourly cross-checks, the second run reused the same years rather than fresh data, and the one-hour history covers under three years. A very small real edge remains possible, just far too faint to claim from this record, and another person's written definition of a "strong candle" might behave differently.

Taken together, the viral rule lost money on crypto and barely matched random picking on stocks. Whenever you see a profitable backtest, check the price data, look for vanished companies, and race it against a blind pick.

*This is a write-up of an experiment with simulated trades, not financial advice.*

## Sources

- Earlier crypto test using the same fixed rule: [I Backtested a Viral Fibonacci Entry on Crypto. Random Picks Did Better.](/blog/backtesting-a-viral-fibonacci-entry/)
- Historical S&P 500 daily and hourly price series spanning 2006 through December 2026 (simulated execution only).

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
  .wsp-fig figcaption {
    margin-top: .65rem;
    font-size: .88rem;
    line-height: 1.45;
    color: var(--muted);
  }
</style>
