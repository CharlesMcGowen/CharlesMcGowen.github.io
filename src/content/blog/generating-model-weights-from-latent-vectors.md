---
title: "Generating Model Weights from Latent Vectors: Inside a Mixture-of-Experts Weight Generator"
description: "How a small weight generator turns a compact summary vector into a ready-to-load language add-on or standalone model, and what breaks when you feed it an entire 1828 algebra textbook."
summary: "A small weight generator shrinks reference passages into a 64-number summary vector, blends two of six stored templates, and writes a GPT-2 add-on file in milliseconds while protecting everyday English. Feeding all of Euler's 1828 Elements of Algebra from back to front instead of front to back changed the generated weights only by tiny rounding noise because averaging chunks erases chapter order, and plain text or simple structured messages beat 64-number summaries on two-fraction word problems where word order decides which number gets subtracted."
pubDate: 2026-12-24
tags: ["AI & Systems", "Python"]
---

<figure class="wsp-fig">
  <img src="/blog/generating-model-weights-from-latent-vectors/hero_euler_prism.jpg" alt="Editorial illustration of an open antique book dissolving into golden and mint dust motes through a brass optical prism lens and reforming into a faceted crystal." />
</figure>

In OpenAI's December 23, 2026 report ([*A sonnet for another machine*](https://openai.com/index/surprising-agent-behavior-in-eim1/)), 17 AI agents (`EIM-1`) spent a long weekend exchanging plain-English messages and running more than 100 training runs to build smaller language models from their own poems and chat logs.

That workflow sends readable text back and forth and builds each new model with a slow training loop. A common follow-up question is whether two models could instead trade compact lists of hidden numbers (sometimes nicknamed "neuralese," or continuous latent vectors) and turn those numbers straight into a working model file in one step.

An earlier post ([Testing 'Neuralese' for Multi-Agent Token Costs](/blog/kv-cache-relay-vs-neuralese/)) looked at passing internal caches between calls to the same model and found that compression trades away exact word recall. A companion story ([When Models Make Models](/blog/when-models-make-models/)) looked at where one-step weight generation works and where it breaks. This post walks through what actually happens inside the weight generator, and what survived when we fed it Leonhard Euler's entire 1828 *Elements of Algebra*.

## Three small model packages staged for later inspection

We packaged three standalone experiments under the MIT license (staged locally under `CharlesMcGowen`; public Hugging Face upload pending):

- `CharlesMcGowen/latent-moe-hypernet-gpt2-lora` reads reference text, squeezes it into a compact summary vector, and writes a small add-on file for frozen `GPT-2` in a few milliseconds.
- `CharlesMcGowen/latent-moe-micro-transformer` turns a short batch of visual examples into a standalone two-layer Transformer file that runs without the generator present.
- `CharlesMcGowen/latent-synthesized-tiny-gpt` holds the two standalone *TinyStories* language models from the `EIM-1`-sized experiment, ready to load and sample directly.

Every saved weight file reloads inside a fresh Python process with no generator code installed and no extra training steps at load time.

## How six reusable templates build an add-on in one step

Normally, a Mixture-of-Experts model picks specialist layers for every single word it reads. Here, the choice happens once per bundle of text.

Building a `GPT-2` add-on from a set of reference passages takes four simple steps:

1. Frozen `GPT-2` reads each passage and condenses its internal state into one average summary per window.
2. A small reader network shrinks each summary down into a short list of 64 numbers (a latent vector) and averages those lists across the whole bundle.
3. A router looks at that 64-number summary, picks the two best-matching weight templates out of six stored templates, and decides how heavily to blend them.
4. Those two blended templates scale the add-on weights in the upper layers of `GPT-2` and write a finished file to disk.

Train that generator without any guardrail, and everything collapses into one habit. Every subject gets squeezed into the same corner, so the generator writes almost the same generic add-on no matter what text you hand it, hurting everyday English along the way.

Two simple fixes broke that habit: spreading the 64-number summaries out evenly so different topics stay separated, and adding the everyday-English safety rule from [When Models Make Models](/blog/when-models-make-models/) so generated add-ons stop overwriting normal prose. The exact same recipe also emits standalone tiny visual Transformers, as long as every stored template shares the same starting layout.

## Reversing Euler's whole algebra book barely changed a single weight

Testing on short research-paper bundles leaves an obvious question: what happens when you hand the frozen reader an entire book?

We took the [1828 English edition of Leonhard Euler's *Elements of Algebra*](https://archive.org/details/elementsofalgebr00eule) from the Internet Archive, split the full book into consecutive chunks, and passed all of them through the reader. Averaging the summaries produced one 64-number vector for the whole book. The router picked two templates and wrote out a fresh `GPT-2` add-on file. Reading the whole book shifted the generated weights noticeably compared with reading only the opening pages.

Before looking at the chart below, make a quick guess. Suppose you reverse the entire book from back to front (last chapter first, opening chapter last), recompute the 64-number summary, and build a new add-on. How much do the generated weights change?

**Virtually zero.** Only ordinary rounding noise separates the forward book from the backward book.

Because the reader simply averages all the chunk summaries together, every chapter counts the same no matter where it appears. Chapter order vanishes completely.

<figure class="wsp-fig">
  <img src="/blog/generating-model-weights-from-latent-vectors/fig1_latent_moe_pipeline_and_collapse.png" alt="Left: unregularized single generator collapses summaries and emitted weights into the same direction, while spreading summaries out with six templates fixes the collapse. Right: feeding all of Euler's 1828 algebra book changes the add-on strongly compared with five excerpts, while reversing the entire book leaves only rounding noise." loading="lazy" />
  <figcaption>Left: Without spreading summaries apart and routing across templates, the generator emits almost the same update for every topic. Right: Reading all of Euler's book shifts the add-on noticeably relative to the opening excerpts, while reversing the entire book from back to front leaves only tiny rounding differences.</figcaption>
</figure>

Asking the finished book add-on twelve fraction questions taken straight from Euler's pages showed the difference between shifting style and memorizing facts. Without the relevant page pasted into the prompt, plain `GPT-2`, the opening-pages add-on, and the whole-book add-on all missed every free-form answer (on *"What is 1/2 + 1/3?"*, the whole-book add-on simply echoed *"The answer is 1/2 + 1/3"*).

Even pasting the scanned page into the prompt ran into a surprise in the source file itself: the library's automated scan had mangled every single stacked fraction across those five pages. Once those pages were retyped cleanly with slash notation, plain `GPT-2` and the add-on both improved on multiple choice, yet still missed every free-form calculation. A 64-number style summary nudges phrasing toward math without storing lookup answers or doing exact arithmetic.

## Why a tiny summary vector struggles with word order

Next we tested whether a 64-number summary vector can carry an exact instruction between two pieces of software on simple two-fraction word problems.

When the receiver got plain English text or a simple structured message like `(operation, first number, second number)`, it got every unseen wording and every single-word edit right. When the frozen reader tried to match a new wording to the closest 64-number summary vector on file, it almost never found the right expression.

To check whether the problem was just the matching rule, we replaced the two fractions in reading order with placeholders `A` and `B`, and trained a small classifier to pick `A + B`, `A - B`, or `B - A` across unseen phrasings. Make one more guess before looking at the chart: did starting from the pretrained reader beat starting from completely random weights?

**No, both tied.** A simple classifier sitting straight on top of frozen `GPT-2` features beat both of them.

<figure class="wsp-fig">
  <img src="/blog/generating-model-weights-from-latent-vectors/fig2_latent_message_vs_discrete_readout.png" alt="Left: plain text and structured messages solve every unseen wording and edit, while nearest matching on the frozen 64-number vector fails on almost all unseen wordings. Right: training the classifier lifts performance, yet the pretrained reader ties random starting weights and trails a simple classifier on frozen GPT-2 features." loading="lazy" />
  <figcaption>Left: Plain text and structured messages preserve exact meaning across unseen wordings and edits; nearest matching on the frozen summary vector fails. Right: With training, the pretrained reader ties a randomly initialized copy and trails a simple classifier on raw frozen <code>GPT-2</code> features.</figcaption>
</figure>

Looking at the mistakes showed exactly what got lost. The reader usually spotted whether a question meant addition or subtraction, yet it struggled to tell which fraction got subtracted from which. Every single run of the fine-tuned reader missed *"How much of A is left once B has been used?"*

Compressing text into a short vector works fine for nudging a weight generator toward a general topic and tone. It falls short as a replacement for plain text or structured messages whenever exact word order decides the answer.

## Checking the packaged files once uploaded

Once the three staged packages are uploaded to Hugging Face, checking Euler's reproducible add-on takes a short Python script:

```python
from huggingface_hub import snapshot_download
from pathlib import Path
import subprocess, sys

pkg = Path(snapshot_download("CharlesMcGowen/latent-moe-hypernet-gpt2-lora"))

# 1. Verify exact reproduction of Euler's add-on from the saved 64-number book summary
subprocess.run([sys.executable, str(pkg / "synthesize_and_infer.py"), "--verify"], check=True)

# 2. Encode new text into a summary vector and emit a fresh add-on file
subprocess.run([
    sys.executable,
    str(pkg / "synthesize_and_infer.py"),
    "--text", "Keeping adapters in separate directions prevents them from colliding.",
    "--export-adapter", "custom_lora.safetensors",
], check=True)
```

In the other two packages, `python modeling_micro_transformer.py --verify` checks standalone visual Transformer emission and file-integrity checks, and `python infer.py --scale 1140k` generates sample stories straight from the standalone *TinyStories* checkpoint.

## References

- OpenAI (December 23, 2026), [A sonnet for another machine: A report of surprising agent behavior in EIM-1](https://openai.com/index/surprising-agent-behavior-in-eim1/)
- Companion stories: [When Models Make Models](/blog/when-models-make-models/) and [When Nine Seconds of Raw Bytes Beat Fifty Million Trained Weights](/blog/when-nine-seconds-of-bytes-beat-fifty-million-weights/)
- Earlier latent-vector comparison: [Testing 'Neuralese' for Multi-Agent Token Costs](/blog/kv-cache-relay-vs-neuralese/)
- File-format walkthrough: [Writing Neural Network Weights Directly](/blog/reading-a-printed-neural-network/)
- Leonhard Euler (1828 English edition), [*Elements of Algebra* (Internet Archive)](https://archive.org/details/elementsofalgebr00eule)
- Related papers: [Coconut (arXiv:2412.06769)](https://arxiv.org/abs/2412.06769), [LeJEPA / SIGReg (arXiv:2511.08544)](https://arxiv.org/abs/2511.08544), [Doc-to-LoRA (arXiv:2602.15902)](https://arxiv.org/abs/2602.15902), and [Derehag's Doc-to-LoRA Analysis (arXiv:2611.30825)](https://arxiv.org/abs/2611.30825)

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
