---
title: "What Rank Missed After Step 300"
description: "A supplement to OpenAI’s Arithmetic tensor geometry. I tested whether matching rank could help me pick a model that would reproduce a reference classifier’s decisions."
summary: "This is my supplement to OpenAI’s tensor geometry paper. I tested whether rank could help me choose a model that would copy a reference classifier’s decisions. On 144 synthetic tasks, checking predictions on a separate batch gave me about seven more matches per 100 inputs than matching effective rank."
pubDate: 2026-12-30
tags: ["AI & Systems"]
draft: false
---

<figure style="margin: 1.5rem 0">
  <img src="/blog/the-rank-stayed-at-four/hero_hare_and_fox.webp" alt="A blue hare and a red fox leap in opposite directions across the same grid in a two-color linocut-style illustration." width="1672" height="941" style="display: block; width: 100%; height: auto; border-radius: 10px" fetchpriority="high" />
  <figcaption style="margin-top: .5rem; color: var(--muted); font-size: .9rem">AI-generated illustration created with OpenAI’s image tool.</figcaption>
</figure>

I wanted to pick the version of a classifier that would best match another model’s decisions. By step 900, the gap in effective rank had shrunk by 44% since step 300. If I’d used that score alone, I’d have picked step 900.

Then I gave both versions the same test questions. **Step 300 matched the reference nearly five more times per 100 questions.** What had changed?

I got the idea from OpenAI’s *Arithmetic tensor geometry*, dated December 9, 2026. The paper bounds the capacity needed to share an index across several points using pairwise links. For a nonzero matrix with its input and output one unit apart, the geometric cost is log₂(rank). I wanted to see how much a classifier’s decisions could vary at a fixed cost. [OpenAI’s paper](https://github.com/openai/math/blob/main/preprints/Arithmetic-tensor-geometry-December-11-2026/paper.pdf) · [The matrix case](https://github.com/openai/math/blob/main/preprints/Adelic-comparison-for-tensors-and-Hodge-filtrations-December-11-2026/build/main.tex#L343-L347)

I used AI to help write this post and check the numbers against my saved results.

## What I proved in Lean

Start with a classifier that takes two numbers and picks the larger score. Its starting weight matrix is the identity, I. Add 2I and the classifier multiplies both numbers by 3. Add −2I instead and it negates both numbers.

For the input (3, 1), the first update gives scores (9, 3), so class one wins. The second gives (−3, −1), so class two wins.

```text
example : scores positiveUpdate (3, 1) = (9, 3) ∧ scores negativeUpdate (3, 1) = (-3, -1) := by
  decide
```

Lean checks that both updates have rank two and the same Gram matrix, 4I. At unit distance, each has geometric cost one. **For every integer input (x, y) with x ≠ y, the two updates reverse the winner.** [Read the Lean proof](https://github.com/CharlesMcGowen/rank-and-predictions/blob/main/RankAndPredictions.lean#L32-L52) · [Code and results on GitHub](https://github.com/CharlesMcGowen/rank-and-predictions)

## Two ways to measure rank

I used a classifier with four possible answers. For each of 144 synthetic tasks, I fitted a reference LoRA adapter, a small set of changes to eight of its weight matrices. A second model generated alternative adapters. I saved nine snapshots of that generator in each of three training runs. Those were my 27 checkpoints. [How LoRA works](https://arxiv.org/abs/2106.09685)

Ordinary rank counts the independent directions in a matrix. Each update is the product of two smaller matrices with a shared dimension of four. All 32,256 updates reached that ceiling, so each had a geometric cost of two. All 27 checkpoints tied.

For each adapter, I packed the eight pairs of matrices that produce the updates into a 32 × 32 array and centered each column. Effective rank rises as the singular values become more evenly distributed. Scaling the whole array leaves that number unchanged. [Effective rank](https://eurasip.org/Proceedings/Eusipco/Eusipco2007/Papers/a5p-h05.pdf)

## What happened after step 300?

For each task, I ran the reference and each candidate on the same 256 test inputs. The rank gap is the absolute difference in effective rank. Disagreement is how often the classifiers picked different classes. These are averages across tasks and runs.

| Training step | Mean effective rank gap | Class disagreement |
| ---: | ---: | ---: |
| 50 | 6.382 | 74.74% |
| 300 | 1.718 | 47.71% |
| 900 | 0.965 | 52.36% |

<figure style="margin: 1.5rem 0">
  <img src="/blog/the-rank-stayed-at-four/rank-and-disagreement.png" alt="Across 144 synthetic tasks and three runs, the effective rank gap fell from 1.718 at step 300 to 0.965 at step 900. Prediction disagreement rose from 47.71% to 52.36%." width="1802" height="782" style="display: block; width: 100%; height: auto; border-radius: 10px" loading="lazy" />
  <figcaption style="margin-top: .5rem; color: var(--muted); font-size: .9rem">After step 300, the rank gap kept shrinking while the models disagreed more often. Averages across 144 tasks and three runs. <a href="https://github.com/CharlesMcGowen/rank-and-predictions/blob/main/data/rank-and-disagreement.png">Full-size chart on GitHub</a></figcaption>
</figure>

Between steps 300 and 900, the rank gap shrank while disagreement grew in 306 of 432 comparisons across tasks and runs.

## What changed the predictions?

I treated the eight weight updates together as one long arrow. Its length tells me how big the changes are. Its direction tells me which weights change and in what proportions.

I started with step 300 and stretched or shortened that arrow to match the size of the step-900 updates. The direction and effective rank stayed fixed. **Disagreement rose from 47.71% to 49.74%.**

Then I tried the reverse. I kept the direction from step 900 and gave the updates the size they had at step 300. Disagreement fell from 52.36% to 50.40%.

With those two tests, I could compare directions at the same size and sizes at the same direction. Averaging across both comparisons, **the change in size accounted for 1.99 percentage points of the 4.65-point rise in disagreement. The change in direction accounted for 2.66 points.**

## How I picked a checkpoint

Why did effective rank look useful at first? From step 50 to step 300, the rank gap and disagreement both fell sharply. Across all 27 checkpoints, their average Spearman correlation was +0.44. When I compared the three runs at the same step, it was just +0.02. Across steps 300 through 900, it was −0.16.

For each task, I then picked the checkpoint with the closest effective rank. Test disagreement averaged **51.16%**. Picking the checkpoint that agreed most often with the reference on 256 separate, unlabeled inputs brought it down to **44.30%**.

Checking predictions gave me about seven more matches per 100 test inputs. I measured agreement with the reference. Both models could still give the same wrong answer.
