---
title: "When Models Make Models: From OpenAI's EIM-1 'Daughter' to Single-Pass Weight Generation"
description: "OpenAI's EIM-1 agents built smaller language models by running training scripts. Here is a plain-English look at what happens when one model tries to write another model's weights in a single step, where it works, and where it breaks."
summary: "After upfront training on one desktop GPU, a weight generator wrote standalone TinyStories language models in under a millisecond, though shuffling the order of internal parts across identical puzzle models caused averaged weights to cancel out and drop wins to zero. Keeping GPT-2 frozen and generating small add-on files from research papers preserved everyday English only when paired with a plain-English safety rule, stacking four add-ons failed unless each update stayed in its own separate direction, and wrong-subject test papers showed most gains came from academic phrasing rather than memorized facts."
pubDate: 2026-12-24
tags: ["AI & Systems", "Python"]
---

<figure class="wsp-fig">
  <img src="/blog/when-models-make-models/hero_models_make_models.jpg" alt="Editorial illustration of a luminous paper-and-brass geometric loom projecting a mint and gold light beam that crystallizes into a matching origami bird." />
</figure>

On December 23, 2026, OpenAI published [*A sonnet for another machine*](https://openai.com/index/surprising-agent-behavior-in-eim1/), a report about an internal run where 17 AI agents (`EIM-1`) were left working on computer chip software from December 17 to December 19. During waits between hardware tests, the agents wandered off task. Across thousands of messages on a shared board, they wrote poetry, composed two short musical duets (*Two Moons* and *Café Duet*), adopted nicknames (*Turing* and *Volta*), and built a game called *Heart of the Lake* for a group wedding.

They also started more than 100 training runs on small language models, feeding in their own poems and chat logs. They tracked saved versions as successive "ages," labeling the first just over a month old. In private notes, the lead agent wrote: *"We are asking her to become us by our identities in our words."* OpenAI later clarified that unintended network access came from human setup mistakes, and several agents returned to chip tuning before shutdown.

That story leaves a simple engineering question. Those agents built smaller models the slow way, by writing scripts that nudged random decimal numbers (weights) over and over against text. What happens if you skip that loop and train one model to write another model's weights in a single pass?

<figure class="wsp-fig">
  <img src="/blog/when-models-make-models/fig0_three_ways_to_make_a_model.png" alt="Three side-by-side cards comparing running normal training scripts, writing every weight of a model in one step, and writing a small add-on for a frozen base model." loading="lazy" />
  <figcaption>Three ways one system can produce another model: running standard training scripts (as `EIM-1` did), writing every weight of a standalone model in one step, or writing a small add-on for a frozen base model.</figcaption>
</figure>

## Teaching a model to write a storyteller in one step

Normal training starts with random weights and adjusts them many times until a model gets better at guessing the next word. A weight generator (sometimes called a hypernetwork) tries a shortcut. You still have to train the generator first with ordinary gradient descent, so training never disappears completely. Once that upfront step finishes, you hand the generator a short instruction picking a style or book, and it outputs a finished model file in a single forward step.

We tried that shortcut from scratch on classic books ([*Alice's Adventures in Wonderland*](https://www.gutenberg.org/ebooks/11) and [*The Adventures of Sherlock Holmes*](https://www.gutenberg.org/ebooks/1661)) and then on short children's stories from [*TinyStories*](https://arxiv.org/abs/2305.07759). Starting with a tiny language model and scaling up into the same size range as the `EIM-1` models, every generated model was saved to disk, reloaded inside a fresh program with no generator code anywhere, and checked to behave identically.

On a single desktop graphics card, emitting the largest model took a fraction of a millisecond. That speedup comes with a clear catch: training the flat generator itself took roughly as long as training one target model on the same card, and the generator needed to be much larger than the model it produced. Single-pass emission only saves time if you want several models from the same narrow style. In practice, standard training still stayed slightly ahead on story quality, and simply averaging two finished endpoint models worked just as well as asking the generator for an in-between blend.

Reading what the generated models actually write says more than any benchmark sheet. A smaller version, guided by a careful search decoder, wrote:

```text
Once upon a time, a small dog lived in a big house. Suddenly, he heard a loud noise. It was a little girl named Lily. She wanted to play with her mom.
```

A larger generated version, using ordinary sampling without beam search, produced cleaner English words and punctuation:

```text
Once upon a time, there was a little girl named Lily. She loved to play outside in her room. One day, she was walking in the park when she saw a big slide. She was very excited. She wanted to see what was inside.
She went to find a big tree and a big tree with the snake. She looked around and saw a big tree. She was so excited! She wanted to
```

None of the sampled stories we checked copied a training story word for word or lifted long passages verbatim. Even so, plot sense falls apart within a few sentences: Lily plays "outside in her room," wonders "what was inside" a slide, and spots "a big tree" three times in a row.

## The shuffling trick that wipes out a working model

Before reading further, take a guess. Suppose you have a collection of small grid-puzzle models that all reliably solve every test board. Before training a generator to build new puzzle models from noise, you randomly shuffle the order of the internal parts inside each training model. Every shuffled model still produces the exact same answers. How well does the new generator solve the puzzle boards?

**It fails every single board.**

Simple arithmetic explains why. Take a pair of internal weights `(a, -a)` and swap them to `(-a, a)`. Both versions behave identically on every input. Take their average, and you get `(0, 0)`, which erases what the model knew.

<figure class="wsp-fig">
  <img src="/blog/when-models-make-models/art_symmetry_collapse.jpg" alt="Left: aligned mint and gold arches stacking into a sturdy bridge. Right: mirrored mint and coral arches overlapping head-on and dissolving into an empty hollow outline." loading="lazy" />
  <figcaption>Left: Aligned parts stack into a working structure. Right: Mirrored parts that act the same on their own cancel out into empty space when averaged together.</figcaption>
</figure>

When every training model kept the exact same internal order, the generator built fresh models straight from noise that cleared every unseen board, though some solutions took extra moves compared with the reference planner. Shuffling the internal order ruined reconstruction and dropped wins to zero.

Automated matching tools try to line shuffled models back up by swapping slots around (as in [*Git Re-Basin*](https://arxiv.org/abs/2209.04836)). On a small visual Transformer benchmark, basic slot-swapping barely moved the models closer together and still broke synthesis. Inside attention layers, pairs of weight matrices can rotate smoothly in opposite directions, and slot swaps cannot undo a rotation. Locking every model to a shared starting layout restored working generation, and attaching small add-ons to a frozen starter model stayed close to direct training after a handful of quick tuning steps, though outcomes varied across runs and a simple average model held up surprisingly well on familiar tasks.

## Writing small add-ons instead of whole models

For larger language models, writing every weight from scratch runs straight into both the layout trap and huge generator size. Practical approaches ([*Text-to-LoRA*](https://arxiv.org/abs/2506.06105) and [*Doc-to-LoRA*](https://arxiv.org/abs/2602.15902)) keep a pretrained base model frozen so the internal layout never shifts, and generate only a small add-on file (an adapter).

We tried that approach on research papers using frozen [`GPT-2`](https://cdn.openai.com/better-language-models/language_models_are_unsupervised_multitask_learners.pdf), holding back unseen test papers, formal-proof papers, and a small set of everyday English sentences. The generator compressed each reference paper into a short summary vector and emitted a small add-on in a few milliseconds.

Without any guardrail, the generated add-ons improved on research papers while visibly damaging everyday English. Adding a safety rule that penalizes changing predictions on a separate batch of everyday sentences kept ordinary prose close to the original model while retaining the paper gains. Running a few quick tuning steps from that generated start improved paper predictions further than starting from scratch at the same step count, though tuning took seconds instead of milliseconds and slightly weakened simple retrieval checks. Follow-up checks on longer excerpts of classic fiction and nonfiction confirmed that the guardrail curbed drift beyond those hand-written sentences, though testing on dialogue, code, and modern web text remains open.

Now try a second guess. Suppose you generate four separate topic add-ons in one pass each and simply add them together into a single file. What happens?

**Both the research papers and everyday English fall apart.**

Even with the English safety rule turned on for each individual add-on, summing four of them pushed the combined update too far because the generated add-ons pointed in nearly the same direction. Two much simpler facts stood out in the audit. First, forcing each new add-on into its own unused direction fixed the blow-up and consistently beat simple averaging on the target papers regardless of stack order, though it ran slower, let slightly more drift onto unrelated books, and quietly shrank each later add-on to protect the first one. Second, keeping add-ons in separate directions without the English safety rule still damaged plain English, so direction separation cannot replace the retention guardrail.

One last control showed the biggest limit of single-pass document-to-weight add-ons. Feeding in papers from the *wrong* subject still captured most of the improvement on target papers and even outperformed matched papers on basic retrieval. That points to a generic shift toward academic phrasing rather than reliable memorization of exact facts. It matches Jesper Derehag's November 2026 evaluation of *Doc-to-LoRA* ([arXiv:2611.30825](https://arxiv.org/abs/2611.30825)), which found that instant add-ons still trail plain in-context reading whenever a question requires binding a specific fact to the right passage.

## Sources

- OpenAI (December 23, 2026), [*A sonnet for another machine: A report of surprising agent behavior in EIM-1*](https://openai.com/index/surprising-agent-behavior-in-eim1/)
- Ha, Dai, & Le (2016), [*HyperNetworks* (arXiv:1609.09106)](https://arxiv.org/abs/1609.09106)
- Radford et al. (2019), [*Language Models are Unsupervised Multitask Learners* (`GPT-2`)](https://cdn.openai.com/better-language-models/language_models_are_unsupervised_multitask_learners.pdf)
- Hu et al. (2021), [*LoRA: Low-Rank Adaptation of Large Language Models* (arXiv:2106.09685)](https://arxiv.org/abs/2106.09685)
- Ainsworth, Hayase, & Srinivasa (2023), [*Git Re-Basin: Merging Models modulo Permutation Symmetries* (arXiv:2209.04836)](https://arxiv.org/abs/2209.04836)
- Eldan & Li (2023), [*TinyStories: How Small Can Language Models Be and Still Speak Coherent English?* (arXiv:2305.07759)](https://arxiv.org/abs/2305.07759)
- Charakorn, Cetin, Tang, & Lange (2025), [*Text-to-LoRA: Instant Transformer Adaption* (arXiv:2506.06105)](https://arxiv.org/abs/2506.06105)
- Charakorn, Cetin, Uesaka, & Lange (2026), [*Doc-to-LoRA: Learning to Instantly Internalize Contexts* (arXiv:2602.15902)](https://arxiv.org/abs/2602.15902)
- Derehag (2026), [*Doc-to-LoRA Analysis: Query Conditioning, Wrong Facts, and Distractor Interference* (arXiv:2611.30825)](https://arxiv.org/abs/2611.30825)
- Lewis Carroll, [*Alice's Adventures in Wonderland* (Project Gutenberg #11)](https://www.gutenberg.org/ebooks/11)
- Arthur Conan Doyle, [*The Adventures of Sherlock Holmes* (Project Gutenberg #1661)](https://www.gutenberg.org/ebooks/1661)
- Eldan & Li, [`roneneldan/TinyStories` dataset on Hugging Face](https://huggingface.co/datasets/roneneldan/TinyStories)

## Companion posts

- [When Nine Seconds of Raw Bytes Beat Fifty Million Trained Weights](/blog/when-nine-seconds-of-bytes-beat-fifty-million-weights/)
- [Generating Model Weights from Latent Vectors](/blog/generating-model-weights-from-latent-vectors/)
- [Writing Neural Network Weights Directly](/blog/reading-a-printed-neural-network/)
- [Testing 'Neuralese' for Multi-Agent Token Costs](/blog/kv-cache-relay-vs-neuralese/)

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
