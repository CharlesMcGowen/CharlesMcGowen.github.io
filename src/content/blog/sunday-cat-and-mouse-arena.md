---
title: "Cat and Vacuum AI: Writing Neural Network Weights for Both Sides of Midnight Snack"
description: "A small grid game my daughter loved turned into a four-part look at writing neural network weights straight from rules, then putting hand-built brains on both the cat and the robot vacuums."
summary: "Replacing scripted patrol loops in the Midnight Snack grid game with live chasing neural networks (<100 active weights per robot vacuum) dropped a local-neighborhood cat network to 3 wins out of 12 games due to short sightlines. Expanding the cat policy to a nine-head attention network with two-tile lookahead rays and room-wide distance tie-breakers raised wins to 8 of 12 at roughly 60 ms per turn in JavaScript, while editing 3 readout weights turned the chaser vacuum into a choke-point blocker."
pubDate: 2026-12-20
tags: ["AI & Systems", "Python"]
---

<figure class="wsp-fig">
  <img src="/blog/sunday-cat-and-mouse-arena/hero_cat_vacuum_arena.jpg" alt="Editorial illustration of an isometric cream-and-teal tiled kitchen floor where a small ceramic cat tracks mint fish tokens while two brass disc vacuums project coral arcs from opposite corners." />
</figure>

This whole project started with a small grid game I made called *Midnight Snack*. My daughter loved playing it. You guide a cat named Sunday across a kitchen floor to grab fish snacks and get back to bed before sunrise, dodging robot vacuums named Dusty and Pip.

The goal was educational: see what a game-playing neural network looks like when its weights are calculated directly from rules rather than learned over thousands of practice games. The first example, shown in [an earlier walkthrough](/blog/reading-a-printed-neural-network/), used just over a thousand hand-calculated weights to clear all twenty-eight nights against fixed patrol loops.

From there, the experiment grew to separate *seeing* the board from *deciding* the move. A small visual encoder watched raw game frames from one floor layout and converted them into clean tile and direction signals, clearing every tested layout afterward. In a middle experiment, a small generator learned from cleanly ordered examples to build a brand-new attention-based game policy straight out of random noise, solving all forty unseen boards. When the internal parts of those examples were shuffled beforehand, that same generator failed every single board.

To keep credit honest: the visual encoder and the weight generator both used normal training, while the game-playing policies themselves ran with zero training episodes on gameplay.

Once the cat could handle fixed patrol routes, the next step was replacing those scripted paths with neural networks on both sides of the kitchen floor.

<figure class="wsp-fig">
  <img src="/blog/sunday-cat-and-mouse-arena/arena_preview.png" alt="Browser-based Cat-and-Mouse AI Arena showing Sunday the cat facing Dusty the vacuum with live move scores along the bottom" loading="lazy" />
  <figcaption>The browser arena running both neural networks locally in JavaScript, with live scores for every move across the bottom panels and blocked moves marked in red.</figcaption>
</figure>

## Building robot vacuums that actually corner the cat

Each vacuum runs a tiny network with fewer than a hundred active weights. A repeating loop spreads three distance waves across the floor: how far every tile sits from Sunday, how far from remaining fish or the bed, and how far from the other vacuum. A simple final layer picks the highest-scoring legal step.

Dusty chases straight ahead and carries a quick two-tile dash followed by a short recovery turn. Pip joins in two-vacuum boards with a wider alert pulse and a built-in spacing habit that pushes it around the opposite side of the kitchen table to form a pincer. A separate attention-based vacuum design can also scan straight lanes two and three tiles ahead for dash shots.

## Why the smaller cat stopped winning

To test how well different cat designs survive live hunters, each version played twelve games: four one-on-one boards where sweep zones stay visible, four two-vacuum ambush boards with Dusty and Pip working together, and four blind one-on-one boards where Dusty hides its sweep stripes.

The simplest grid cat lost all twelve games. Giving the grid cat a wider danger zone lifted it to **three wins out of twelve**, yet it still lost every two-vacuum board and every blind one-on-one board, getting caught in fewer than nine turns on average. An early five-head attention cat also stalled at three wins out of twelve.

The failure came from tunnel vision. A small neighborhood filter only spots danger within two tiles of the vacuum. When Dusty sits across the room, the cat receives no hint of which direction feels safer, defaults to wandering toward Dusty's side of the floor, and runs out of time before sunrise.

## Wider sightlines fixed the blind spots

Switching Sunday to a larger nine-head attention network cleared up those blind spots. Five heads inspect the immediate neighboring tiles and the option to wait; four extra heads fire straight two-tile lookahead rays to spot dash lanes ahead of time. A room-wide distance wave also gently nudges early tie-breakers away from Dusty while multiple fish remain, then shuts off once Sunday only needs to sprint back to bed.

Wins jumped from three out of twelve to **eight out of twelve**.

- On visible one-on-one boards, Sunday went from three wins to all four with zero captures.
- On blind one-on-one boards, Sunday jumped from zero wins to three out of four by keeping distance across the whole room and using cardboard boxes as cover.
- On two-vacuum boards, checking for one-exit dead ends stopped Sunday from stepping into corners, pulling off one win where every grid cat lost all four.

## Changing three weights turned a chaser into a goalie

To check how much personality sits inside the final layer, I adjusted just three weights inside Dusty's readout with zero retraining. Instead of rushing straight at Sunday, Dusty started guarding the choke points around the fish snacks. Against the smaller grid cat, Sunday's visible one-on-one wins dropped from two out of four down to zero, held off until sunrise every single game.

## Two clever ideas that made the cat worse

Looking three to fourteen turns into the future sounds smart until you watch it play. Seeing a predicted danger five turns away caused Sunday to step left; Dusty adjusted left on the next turn; Sunday stepped back right; and both danced around the kitchen table until sunrise, knocking one-on-one wins from four down to one or two. Keeping predictions strictly two turns ahead stopped the loop.

Adding a rule against stepping back onto the previous tile also backfired. It kept Sunday from poking out of shelter to bait Dusty's dash and ducking back behind cover while Dusty recovered, turning a clean win into a timeout. That rule came right back out.

## Where the two-vacuum pincer still wins

Even the nine-head attention cat only beat Dusty and Pip together once in four games. Thinking just one move ahead cannot always slip past two flanking robots splitting the kitchen in half.

The JavaScript browser version matched the Python reference closely at roughly sixty milliseconds per turn with zero console errors. A natural next experiment is letting Sunday look two steps ahead for itself and both vacuums together on those remaining pincer boards.

## References

- Tamar et al. (2016), [Value Iteration Networks (arXiv:1602.02867)](https://arxiv.org/abs/1602.02867)
- Vaswani et al. (2017), [Attention Is All You Need (arXiv:1706.03762)](https://arxiv.org/abs/1706.03762)
- Xiao et al. (2023), [Efficient Streaming Language Models with Attention Sinks (arXiv:2309.17453)](https://arxiv.org/abs/2309.17453)
- Assran et al. (2023), [Self-Supervised Learning from Images with a Joint-Embedding Predictive Architecture / I-JEPA (arXiv:2301.08243)](https://arxiv.org/abs/2301.08243)
- Bardes, Ponce, and LeCun (2022), [VICReg: Variance-Invariance-Covariance Regularization (arXiv:2105.04906)](https://arxiv.org/abs/2105.04906)
- Lipman et al. (2023), [Flow Matching for Generative Modeling (arXiv:2210.02747)](https://arxiv.org/abs/2210.02747)
- Liu, Gong, and Liu (2023), [Flow Straight and Fast: Rectified Flow (arXiv:2209.03003)](https://arxiv.org/abs/2209.03003)
- Ainsworth, Hayase, and Srinivasa (2023), [Git Re-Basin: Merging Models modulo Permutation Symmetries (arXiv:2209.04836)](https://arxiv.org/abs/2209.04836)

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
