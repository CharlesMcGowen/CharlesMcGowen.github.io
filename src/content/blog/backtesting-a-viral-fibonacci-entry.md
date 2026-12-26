---
title: "I Backtested a Viral Fibonacci Entry on Crypto. Random Picks Did Better."
description: "A short trading video says to buy the pullback into a Fibonacci zone. I tested every setup on nine months of Kraken crypto prices. It lost before fees and trailed random picks."
summary: "Testing a viral Fibonacci pullback entry across eligible USD spot pairs on Kraken from January through September 2026 produced 2,746 one-hour trades and 6,136 fifteen-minute trades. Roughly three in ten trades won, average return was negative even before fees and spread across all three quarters, and buying random active coins at the same timestamps with identical stop and target distances beat the rule in 100 of 100 comparison runs."
pubDate: 2026-12-21
tags: ["Python", "Notes"]
---

<figure class="wsp-fig">
  <img src="/blog/backtesting-a-viral-fibonacci-entry/hero_crypto_fib.jpg" alt="Editorial illustration of a brushed-brass spiral curve falling through a gold-rimmed glass band while plain ivory and brass cubes rest higher along a calm mint line." />
</figure>

A short trading video came across my feed with a neat four-step recipe. Skip chasing a rally. Wait for the price to drop into a Fibonacci "discount" zone, buy the bounce, and sell above the old high.

The pattern looks convincing on a chart after the move already happened. I wanted to see what happens when you take every setup instead of only the flattering examples, so I tested it across nine months of cryptocurrency prices on the Kraken exchange.

It lost money on both chart speeds I tried. It lost before fees, and it did worse than buying randomly chosen coins at the exact same moments.

## Turning the video into one fixed rule

<figure class="wsp-fig">
  <img src="/blog/backtesting-a-viral-fibonacci-entry/setup.svg" alt="Diagram of the setup: price climbs from a swing low to a swing high, pulls back into the Fibonacci zone roughly three-fifths to four-fifths of the way down, then a strong rising candle triggers a buy with a stop below the low and a target above the high." />
  <figcaption>The four-step pullback pattern: wait for a clear climb, let price dip back into the shaded Fibonacci zone, enter on a strong rising candle, and place the stop below the start and the target above the peak.</figcaption>
</figure>

Traders often call this an "optimal trade entry." Price makes a sharp move upward, drops back roughly two-thirds to four-fifths of that climb, and then prints a strong rising candle. You buy there, put a safety exit just below the bottom of the original climb, and aim slightly above the old high. If neither exit triggers within a hundred candles, you close the trade anyway.

The video leaves vague parts up to guesswork, like how big a climb counts as "strong" and what counts as a strong candle. Software needs firm boundaries, so I locked down plain rules before running the test. A climb had to jump at least five percent and span at least four times the coin's recent typical candle height. A trigger candle had to finish near its top with a solid body covering at least half its full height. The safety stop sat just underneath the swing low, and the profit target sat roughly a quarter of the climb above the swing high.

## Keeping the test honest

Backtests are easy to flatter by accident, so I added five guardrails up front.

- Every dollar-priced coin on Kraken with meaningful daily trading volume (at least \$250,000 over the prior day) stayed in the pool from January through September 2026, skipping stablecoins and regular currencies.
- No future peeking was allowed: a peak only counted after three later candles confirmed it, and every purchase filled at the open of the following candle.
- Each buy and sell paid realistic exchange fees and spread costs.
- Every real trade raced a luck baseline that bought a random active coin at the same moment with matching stop and target distances, repeated one hundred times.
- Rules and pass criteria were written down once beforehand with no tweaking afterward.

To double-check the test harness itself, I also ran it on fake random prices and on prices with a planted winning pattern. It found zero edge in pure noise and caught the planted edge cleanly.

## What happened across nearly nine thousand trades

Across the nine months, the rule triggered 2,746 trades on one-hour charts and 6,136 trades on fifteen-minute charts. Before reading the outcome, take a guess: how often did a trade finish in profit after costs?

**Roughly three trades out of ten won.**

Even more telling, the average trade lost money *before* paying a single cent in fees or spread on both chart sizes and in all three calendar quarters. After trading costs, the gap widened further. Cheaper fees would not have rescued the strategy. On both one-hour and fifteen-minute charts, picking random coins at the exact same times beat the rule in all one hundred comparison runs.

## Why the winners look so convincing in a video

Breaking down the one-hour trades explains why this setup keeps showing up online.

Roughly one trade in five really does play out just like the video, climbing all the way to the target for a gain around twelve percent after costs. That clean winner gets screenshotted and shared. Nearly half of the trades drop straight through the "discount" zone into the safety stop, losing almost eight percent on average, and the remaining three in ten drift sideways until the hundred-candle clock expires at a smaller loss.

Winning trades are bigger than losing trades, which is the core pitch behind clean risk-to-reward charts. They simply did not show up often enough to pay for everything else.

## What this test cannot prove

This covers one written interpretation of the video across one exchange and one nine-month period in 2026. Another trader might define a strong climb or candle differently, though trying dozens of variations on the same months usually creates a lucky winner by accident. I had also used these same nine months for earlier tests, which matters less for a failure than it would for a passing claim. A human trader might choose to skip weaker setups, though anyone claiming skill needs to show every trade taken rather than only the winners.

I ran the exact same rule on decades of S&P 500 stock data next in [the follow-up test](/blog/fibonacci-entry-on-stocks/).

If a trading pitch offers a clean screenshot with no full trade log, no fees, and no losing streaks, treat the screenshot as an illustration rather than proof.

*This is a write-up of an experiment with simulated trades, not financial advice.*

## Sources

- Historical spot market data collected from [Kraken](https://www.kraken.com/) covering January to September 2026 (simulated execution only).
- Follow-up experiment on stocks: [The Fibonacci Entry Made Money on Stocks. So Did Picking at Random.](/blog/fibonacci-entry-on-stocks/)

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
