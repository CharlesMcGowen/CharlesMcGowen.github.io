---
title: "Can One Tiny GPT Match 68 Models in a Single Pass?"
description: "I tested whether a single GPT could match the predictions of 68 models using 16 passages from Alice in Wonderland or Sherlock Holmes."
summary: "Four GPTs outperformed 68 on both books. Using all 63 text positions in each of 16 passages helped a single GPT narrow the gap."
pubDate: 2026-12-28
tags: ["AI & Systems"]
---

<figure style="margin: 1.5rem 0">
  <img src="/blog/can-one-tiny-gpt-match-68-models/alice-and-holmes.webp" alt="An open book illustrated with the White Rabbit and Sherlock Holmes’s detective gear." width="1536" height="1024" style="display: block; width: 100%; height: auto; border-radius: 10px" fetchpriority="high" />
</figure>

I expected 68 tiny GPTs to predict text better than four. On both *Alice’s Adventures in Wonderland* and *The Adventures of Sherlock Holmes*, **the original four did better**.

My goal was to get comparable results from one GPT in a single pass. I designed the experiments and used an AI agent to write the code, run the tests and check the results.

## What to average

Consider this line from [*Alice’s Adventures in Wonderland*](https://www.gutenberg.org/files/11/11-h/11-h.htm).

> Alice was beginning to get very tired of sitting by her sister on the …

Lewis Carroll’s next word was *bank*. Even if a model ranks *grass* first, its probability for *bank* still counts when we average predictions across models.

<figure style="margin: 1.5rem 0">
  <img src="/blog/can-one-tiny-gpt-match-68-models/four-presses.webp" alt="Four small brass printing presses feed paper into a shared tray." width="1536" height="1024" style="display: block; width: 100%; height: auto; border-radius: 10px" loading="lazy" />
  <figcaption style="margin-top: .5rem; color: var(--muted); font-size: .9rem">Averaging four predictions requires four passes through the text.</figcaption>
</figure>

Could I average the models’ weights instead and run just one GPT?

The four models came from two [TinyStories](https://arxiv.org/abs/2305.07759) training runs, each saved at two stages. One used stories starting with “Once upon a time” and the other used stories with different openings.

For each book, I used 16 early passages to estimate how much weight to give each model. I then tested both methods on a later passage from the same book. **Averaging predictions beat combining weights in all 48 trials**, even with the same proportions.

## From four models to 68

I added 64 models trained on different batches of stories and kept the passages fixed. The new single GPT improved on the first in 44 of 48 trials. Yet averaging all 68 models’ predictions gave worse results than averaging the original four.

## More predictions from the same 16 passages

I used [distillation](https://arxiv.org/abs/1503.02531) to train one GPT to approximate the average next-token probabilities of the 68 models.

The first run used one prediction per passage. The second used all 63 text positions in each passage, giving **1,008 predictions from the same 16 passages**.

Using every position improved the single GPT’s results in all 48 trials. It closed 38% of the average gap between the model built by averaging weights and the 68-model average.

Could one GPT match the 68? **None of the 48 trials met the target** of coming within 0.01 nats per token of the group’s score. Even using every available training passage fell short with 40 training updates.
