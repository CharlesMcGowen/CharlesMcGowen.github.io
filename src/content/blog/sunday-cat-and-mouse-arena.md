---
title: "Cat and Vacuum AI: Writing Neural Network Weights for Both Sides of Midnight Snack"
description: "How a game my daughter loved turned into an educational four-part look at writing neural network weights directly: zero-gradient CNNs, a visual encoder reading raw frames, a Transformer from noise, and a live 8/12 chase arena against Dusty and Pip."
pubDate: 2026-12-20
tags: ["AI & Systems", "Python"]
---

This whole project started with a small grid game I made called *Midnight Snack*. My daughter loved playing it. You guide a cat named Sunday around a kitchen floor to grab fish snacks and get back to bed before sunrise, dodging robot vacuums named Dusty and Pip.

The goal here is educational: see how a game-playing neural network works when its weights are written directly from rules instead of trained by playing the game, using zero gradient steps on the policy itself. The first example, covered in [the earlier walkthrough](/blog/reading-a-printed-neural-network/), used a 1,158-weight CNN that swept all 28 nights against fixed patrol routes.

From there, the idea grew into an educational test of how perception and policy weights can be separated. Think of splitting the job across specialists, the way a mixture of experts divides work: a visual **JEPA** encoder watches the gameplay and turns raw RGB frames into structured tile and direction signals, then a separate step emits the weights for a standalone policy network.

To be clear on where training still lived: the game-playing policies themselves ran with zero gradient steps and zero training episodes. The visual JEPA encoder trained strictly on Layout A video frames (effective rank 9.48, solving 38/38 layouts in V1 and 46/46 with 1×1 discrete boundary faces in V2). And in the middle test, a small conditional flow-matching generator trained on canonical checkpoints synthesized a 3,821-weight 5-head Transformer straight out of Gaussian noise, winning 40/40 unseen layouts. Without gauge fixing, that same generator collapsed to 0/40.

Once both CNN and Transformer policies cleared scripted routes, the next step was replacing the fixed patrols with neural networks on both sides: Sunday the cat against Dusty and Pip.

<figure class="wsp-fig">
  <img src="/blog/sunday-cat-and-mouse-arena/arena_preview.png" alt="Standalone browser Cat-and-Mouse AI Arena showing Sunday the cat facing Dusty the neural hunter with live logit bars" loading="lazy" />
  <figcaption>The standalone browser arena running both brains locally in JavaScript. Each side renders live action scores on the bottom panels, with red <code>GATE</code> flags on blocked moves.</figcaption>
</figure>

## Building hunters that actually corner Sunday

For Dusty and Pip, the arena uses small `Conv2d` networks (`PrintedHunterNet`) with 441 parameters and 83 non-zero weights. A 22-layer recurrent loop propagates three distance waves across the kitchen floor: distance to Sunday, distance to remaining fish or the bed, and distance to the other vacuum. A linear readout picks the legal step with the highest score.

Dusty chases directly and fires a 2-tile Turbo Dash on a 3-turn cooldown with 1 turn of recovery. Pip joins in 1v2 games with a 2-tile Full-Alert Pulse and a negative partner weight (`w_flank = -0.78`), which pushes Pip around the opposite side of the table to form a pincer.

There is also a pure 9-head Transformer hunter (`PrintedTransformerHunter`, 821 parameters, 0 `Conv2d` layers) that scans 2-tile and 3-tile straight lanes for Dash and Pulse shots.

## The 1,221-parameter CNN cat hit a wall at 3/12

Against live hunters, the benchmark compares three versions of a local `Conv2d` cat (`PrintedCatEvaderNet`, 1,221 parameters, 264 non-zero weights) with threat-cone expansion set to 0, 1, or 2 steps, plus the 5-head Transformer design (3,388 parameters, 0 `Conv2d` layers).

Each Sunday model played 12 matchups: 4 telegraphed 1v1 boards, 4 coordinated 1v2 pincer boards against Dusty and Pip, and 4 blind 1v1 boards where sweep stripes are hidden.

| Cat model | Architecture | 1v1 telegraphed | 1v2 Dusty + Pip pincer | 1v1 blind | Total wins |
| :--- | :--- | :---: | :---: | :---: | :---: |
| Naive CNN (`cone=0`) | `Conv2d` (1,221p) | 0/4 (2 caught, 2 dawn) | 0/4 (2 caught, 2 dawn) | 0/4 | 0/12 |
| Adversarial CNN (`cone=1`) | `Conv2d` (1,221p) | 2/4 (0 caught, 2 dawn) | 0/4 (3 caught, 1 dawn) | 1/4 (3 caught) | 3/12 |
| Adversarial CNN (`cone=2`) | `Conv2d` (1,221p) | 3/4 (0 caught, 1 dawn) | 0/4 (2 caught, 2 dawn) | 0/4 (4 caught) | 3/12 |
| 5-head Transformer (`cone=2`) | 5-head `Q K^T` (3,388p, 0 `Conv2d`) | 3/4 (0 caught, 1 dawn) | 0/4 | 0/4 | 3/12 |
| 9-head Pursuit Transformer | 9-head `Q K^T` (4,429p, 0 `Conv2d`) | 4/4 (0 caught) | 1/4 | 3/4 (1 caught) | 8/12 |

The `cone=2` CNN failed for a simple reason. On `kitchen_1v1_A`, a 2-step 3×3 convolution sees zero threat signal more than 2 tiles away from Dusty. Sunday fell back on the default North-then-East tie-break, walked into Dusty's half of the room, and stalled until dawn (52/52 turns, 1/3 fish).

In blind 1v1 mode, Dusty caught it on all 4 boards in an average of 8.75 turns.

## Nine attention heads fixed the blind spots

Next, it switched Sunday to `PrintedPursuitTransformerCat`: 4,429 parameters, 538 non-zero weights, and 0 `Conv2d` layers. It treats the 117 floor tiles plus 1 off-board `<WALL>` sink as 118 tokens.

Heads 0 through 4 attend 1 tile out (`N, E, S, W, Stay`). Heads 5 through 8 fire 2-tile straight rays (`Ray-N2, Ray-E2, Ray-S2, Ray-W2`) with 1.0000 attention precision to spot Dash and Pulse lanes. Inside the same graph, an 18-hop geodesic wave (`W_vac = 40 - d_vac`) spreads Dusty's location across the full room.

That lifted every column. In telegraphed 1v1, Sunday moved from 3/4 to **4/4 wins** with 0 captures. The room-wide wave steers opening tie-breaks away from Dusty while 2 or more fish remain (`w = 0.025`, `d_vac >= 6`), then turns off with 1 or fewer fish left so Sunday heads straight home (50/52 on `kitchen_1v1_A`).

In 1v2 pincer mode, ray attention plus a 1-exit pocket count (`Attn_card @ walk_tok`) stopped Sunday from walking into dead-end corners when two vacuums are active. That won `pincer_dash_A` in 34/36 turns where every CNN cat went 0/4.

In blind 1v1, the tactical FFN switches to full-room repulsion (`w = 1.10`) plus cardboard-box shelter juking (`w = 0.55` when `d_vac <= 3`). Wins rose from 0/4 to 3/4 (48/52, 44/52, and 27/36 turns).

## Changing 3 floats turned Dusty into a goalie

To see how much hunter behavior sits in the readout weights, the script changed just 3 floats inside `PrintedHunterNet.action_head` (`w_chase`: 1.00 to 0.25, `w_cut`: 0.22 to 1.15, `w_flank`: -0.25 to -0.80).

No retraining was involved. That flipped Dusty from a direct chaser into an ambush defender guarding the fish choke points. Against `cone=1` CNN cat, Sunday's wins dropped from 2/4 to **0/4**, with 4/4 dawn holds.

## Two ideas that looked smart and tanked the score

Predicting Dusty's path 3 to 14 turns ahead inside `danger_seq` dropped 1v1 wins from 4/4 to 1/4 or 2/4. Sunday saw a predicted threat on turn 5 and detoured left, Dusty mirrored left on the next tick, Sunday detoured right, and both danced around the kitchen table until dawn. Keeping `danger_seq` strictly at t ∈ {0, 1, 2} with the 0.025 far-field tie-breaker ended the oscillation.

An anti-backtrack penalty (`w_prev = -0.35`) also backfired. On `dash_1v1_B`, it stopped Sunday from stepping out of cover to bait Dusty's 2-tile Dash and ducking back inside during recovery. That turned a 32/36 win into a 36/36 dawn loss, so the penalty was removed.

## Where the 1v2 pincer still beats the cat

Even the 9-head Transformer only won **1/4 games** against coordinated Dusty and Pip pincers. On `pincer_1v2_A`, `pincer_1v2_B`, and `pincer_dash_B`, it finished with 1 capture and 2 dawn timeouts. Myopic 1-ply tie-breaking cannot always slip past two flanking networks that split the room.

All tests passed against the vanilla JavaScript port (`< 1e-4` CNN logit diff, `< 1e-3` 9-head Transformer logit diff, roughly 59 ms per turn in headless browser checks with 0 console errors). The open question to test next is whether a 2-ply minimax attention block over `(cat_pos, dusty_pos, pip_pos)` triples can win those remaining pincer boards within 52 turns.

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
