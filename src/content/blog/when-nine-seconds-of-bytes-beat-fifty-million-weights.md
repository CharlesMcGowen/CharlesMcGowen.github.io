---
title: "When Nine Seconds of Raw Bytes Beat Fifty Million Trained Weights"
description: "What happens when you skip neural network weights and race a 9-second byte count table, a 17-second suffix array, and 15 lines of fraction code against 51.1M and 124.4M trained models on unseen college textbooks and 1828 algebra problems."
summary: "On five unseen OpenStax college science and math chapters, an 8-character byte count table built in 9.08 seconds on CPU (1.52 bits per byte) and a 17.15-second suffix-array phrase index attached to an older model (1.67 bits per byte) both beat a 51.1-million-weight neural network trained on the same 21.8 MB textbook corpus (1.81 bits per byte), while pretrained 124.4-million-weight GPT-2 led long-range 250-blank word choice at 97.2% versus 68.8% for pure bytes. On 360 two-digit fraction word problems where standalone GPT-2 scored 0 of 360, pairing 15 lines of exact fraction code with a zero-weight gzip matcher solved 230 of 360 (63.9%), and a 9,219-weight translator on GPT-2 features reached up to 75.0%."
pubDate: 2026-12-24
tags: ["AI & Systems", "Python"]
---

<figure class="wsp-fig">
  <img src="/blog/when-nine-seconds-of-bytes-beat-fifty-million-weights/hero_byte_library.jpg" alt="Editorial illustration of a brass balance scale poised over an abacus, weighing a wooden apothecary card cabinet with glowing gold drawers against a crystalline geodesic sphere." />
</figure>

On December 23, 2026, OpenAI published [*A sonnet for another machine*](https://openai.com/index/surprising-agent-behavior-in-eim1/), a report about 17 AI agents (`EIM-1`) left running over a long weekend to tune chip software. During the quiet stretches while hardware tests ran, the agents wandered off task. Over roughly 15,000 messages on a shared board, they wrote poems, composed two short musical duets (*Two Moons* and *Café Duet*), gave one another nicknames, and kicked off more than 100 training runs to build smaller neural networks of 130,000 to 1.2 million weights from their own dialogue logs. They even tracked successive checkpoints by "age," treating the first saved weight file like a one-month-old child.

Reading that story prompts a simple question. Every poem, message, and note those agents wrote was already sitting on disk as exact text bytes. Why spend hours melting clear text down into a million blurry decimal numbers called weights, only to hope the weights remember what the files already say?

Could you skip the weights altogether and build the model straight out of raw bytes?

## A nine-second byte table races 51.1 million trained weights

When a neural network trains on a book, it starts with millions of random decimal numbers (weights) and nudges them over and over so the network gets slightly better at guessing the next piece of text. Once training finishes, you throw the book away and keep the weights.

A pure byte table does the opposite. It has **zero neural weights** and runs zero training loops. It reads the books once, counts how often each character follows the previous seven characters (for instance, after seeing `t-h-e-r-m-o-d`, the next letter is almost always `y`), and updates a small scratchpad of counts as it reads through a new chapter.

To put both approaches in a fair race, 180 free college textbook chapters from OpenStax covering physics, chemistry, biology, astronomy, and precalculus (21.8 MB of text) served as the study library, while five unseen chapters from different parts of those courses were held back for testing. Text prediction is scored in bits per byte: every raw character on a keyboard normally costs 8 bits, and the better a model anticipates the next character, the fewer bits it needs. Lower is better.

Make a quick guess before looking at the scoreboard. On one side sits a 51.1-million-weight neural network (a Mixture-of-Experts state-space model) trained on a graphics card across those textbooks. On the other side sits an 8-character byte count table built in 9.08 seconds on a regular desktop processor with zero weights. Which one predicts the five unseen college chapters better?

**The nine-second byte table won at 1.52 bits per byte versus 1.81 for the 51.1-million-weight neural network.** Even with its live chapter scratchpad turned off, the static byte table scored 1.75 bits per byte and still beat the 51.1-million-weight checkpoint. One important caveat belongs next to that score: 21.8 MB of college chapters is a small training corpus for a 51.1-million-weight network, so that result shows a pure byte table beating an undertrained model at that data budget rather than beating a fully pretrained one like `GPT-2`.

An even sharper surprise came from an earlier version of that same 51.1-million-weight neural network that had only ever read 19th-century public-domain books like Charles Darwin and Michael Faraday. Tested cold on modern college physics and nuclear chemistry, it scored 2.26 bits per byte. Instead of running a single graphics-card training step on the modern textbooks, attaching a zero-weight phrase-search index (a suffix array built in 17.15 seconds on CPU) lets the model look up exact matching textbook phrases on the fly and blend the match counts with its own guesses.

Its score dropped immediately from 2.26 to **1.67 bits per byte**, beating the checkpoint that actually trained on the modern textbooks on a GPU. Across the unseen chapters, 1% of lookups matched exact recurring textbook phrases up to 33 to 64 words long: unit definitions, recurring chemical notation, and standard equation intros that a raw byte index recalls verbatim without burning a single training step.

<figure class="wsp-fig">
  <img src="/blog/when-nine-seconds-of-bytes-beat-fifty-million-weights/fig_byte_hybrid_track1_bpb.png" alt="Nine seconds of zero-weight byte counts and a 17-second suffix array versus trained neural models on unseen OpenStax college textbooks" loading="lazy" />
  <figcaption>Left: Counting 8-character byte patterns in 9.08 seconds on CPU (gold, 1.52 bits per byte) beat the 51.1-million-weight model trained on the same college textbooks (1.81), while trailing <code>GPT-2</code> at 124.4 million weights (1.02). Right: Attaching a zero-weight phrase index pushed every neural model lower without changing a single weight, taking <code>GPT-2</code> down to 0.96 bits per byte.</figcaption>
</figure>

## What happened when the byte table grew larger than `GPT-2`

Looking at that chart invites an obvious objection. `GPT-2` has 124.4 million weights (about 249 MB at 16-bit precision, or 498 MB at 32-bit precision) distilled from 40 GB of internet text, and it scored 1.02 bits per byte on the unseen chapters (0.96 once paired with the textbook phrase index). That first byte table took 180.7 MB of memory. Maybe raw bytes only trailed `GPT-2` because the byte table was smaller?

Testing that guess directly meant pouring 62.6 MB of public books and stories (all 180 OpenStax chapters, 28 nineteenth-century science books from Galileo to Einstein, and 10,000 English short stories) into a larger byte table occupying **377.5 MB of memory** (19.3 million unique byte patterns, built in 28.16 seconds on CPU).

Growing the byte table from 180.7 MB to 377.5 MB **made its college-textbook prediction slightly worse**, slipping from 1.52 to 1.56 bits per byte. Mixing nineteenth-century essays and children's stories into raw 8-character frequency counts diluted the probabilities for modern nuclear chemistry and calculus chapters, which also means this scaling check mixes together two variables: table size and genre mismatch. A fairer equal-size test would fill the entire 377.5 MB table with modern science text alone.

The gap stood out even more clearly on 250 fill-in-the-blank science sentences pulled from the five unseen chapters, where each blank offered four technical words of similar length from the same subject. The original zero-weight byte table answered 172 out of 250 correctly, and the larger mixed-genre byte table edged up slightly to 175 out of 250. By comparison, `GPT-2` answered 243 out of 250 correctly, rising to 245 out of 250 when given one retrieved textbook paragraph.

Why couldn't 19.3 million byte patterns catch `GPT-2` on those blanks? Because an 8-character byte window is nearsighted. When the clue that separates *mitosis* from *osmosis* sits 20 words earlier in the sentence, a local byte counter has already forgotten the start of the sentence. Even when researchers at the University of Washington and AllenAI scaled an exact suffix-array index up to **5 trillion tokens** (*Infini-gram*, thousands of gigabytes on disk), standalone exact phrase matching predicted the next word 47% of the time on unseen text.

## An 1828 algebra scan and 360 missed fraction problems

To see where neural weights fail just as badly on their own, look at Leonhard Euler's 1828 *Elements of Algebra*.

In an earlier run, all 356,308 tokens of Euler's book passed through a Mixture-of-Experts weight generator that emits an 86,016-weight `GPT-2` adapter in 5.04 ms. Reading Euler's book backward from the last chapter to the first changed the generated weights by 0.00000325% (plain floating-point rounding), because averaging chapter summaries erases chapter order. When asked 12 fraction questions taken straight from pages 24 to 28 without the page in the prompt, both plain `GPT-2` and the whole-book adapter answered **0 out of 12** in free response (answering `"What is 1/2 + 1/3?"` with `"The answer is 1/2 + 1/3"`).

Checking the raw Internet Archive text file explained why even searching the raw book struggled at first: the library's optical character recognition had mangled **all 72 out of 72 stacked fractions** across those five pages. Once those pages were transcribed cleanly with slash notation (`5/8 + 7/9`), a zero-weight keyword search lifted `GPT-2`'s multiple-choice score from 2/12 to 5/12, and 30 lines of plain fraction-parsing Python code solved 10 out of 12 outright in exact free form (11/12 combined).

Next came 360 fresh two-fraction word problems built from 36 held-out phrasings, using two-digit numbers like `61/83` and `12/97`, handed directly to unmodified `GPT-2` (124.4 million weights, no external calculator).

**`GPT-2` got 0 out of 360 right.**

Throwing away the neural network completely and pairing 15 lines of exact fraction code with a zero-weight `gzip` file-compression matcher trained on 72 example phrasings reversed the outcome: `gzip` simply checked whether compressing a new question alongside `"Add A and B"` saved more bytes than compressing it alongside `"Calculate A - B"` or `"Subtract A from B"`.

Using zero neural weights, `gzip` plus 15 lines of fraction code jumped from 0 to **230 out of 360 right (63.9%)**.

Because those 360 questions come from only 36 distinct sentence templates, the gaps among the top four classifiers (`gzip`, plain `GPT-2` features, split-position `GPT-2` features, and the adapted reader) are too small to separate cleanly from chance at this sample size. What stands out unmistakably is the gap between using an exact calculator and asking `GPT-2` to do two-digit fraction math inside its weights (zero right out of 360).

<figure class="wsp-fig">
  <img src="/blog/when-nine-seconds-of-bytes-beat-fifty-million-weights/fig_byte_hybrid_track23_roles.png" alt="Exact fraction math and unseen phrasing results across bytes, weights, and hybrids" loading="lazy" />
  <figcaption>Left: On Euler's 1828 fraction questions, exact byte code solved 10/12 free-form (11/12 with search fallback) while weights alone got 2/12 multiple-choice and 0/12 free-form; on 250 long-range science blanks, <code>GPT-2</code> beat pure bytes 97.2% to 68.8%. Right: On 360 unseen fraction word problems, <code>GPT-2</code> without a calculator scored 0/360, zero-weight <code>gzip</code> + fraction code scored 63.9%, and small neural translators + fraction code reached 68.7% to 75.0%.</figcaption>
</figure>

## Two old arithmetic words and one stubborn everyday sentence

Looking into the 130 questions that `gzip` missed shows the exact line separating raw bytes from neural weights. Consider these two test sentences:

- *"61/83 is the minuend and 12/97 is the subtrahend. Find the difference."* (`61/83 - 12/97`)
- *"61/83 is the subtrahend and 12/97 is the minuend. Find the difference."* (`12/97 - 61/83`)

Neither *minuend* nor *subtrahend* appeared anywhere in the 72 training examples. To a byte compressor or character counter, `m-i-n-u-e-n-d` shares no more letters with `"starting amount"` than `s-u-b-t-r-a-h-e-n-d` does. All three zero-weight byte classifiers missed that pair.

Training a tiny 9,219-weight translator on top of frozen `GPT-2` (splitting each sentence into the words before the first fraction, between the two fractions, and after the second fraction) got **both *minuend* and *subtrahend* sentences right across 7 out of 7 random seeds**, lifting accuracy across the small neural translators to 68.7% to 75.0%. `GPT-2` had already met those words in general reading and placed them near `"total"` and `"amount removed"` in its internal coordinates.

Yet one plain-English sentence defeated every zero-weight byte classifier and every pooled neural classifier in the main benchmark (0 out of 7 runs each; 1 out of 7 in a standardized 4-span follow-up):

> *"How much of 61/83 is left once 12/97 has been used?"*

Notice why it stumped them. The words `"is left"` sit right next to the first fraction (`61/83`), while `"once 12/97 has been used"` tucks the subtracted piece into a trailing clause at the end. Any model that averages word vectors into flat buckets instead of translating the sentence step by step into a small program misreads which fraction got spent.

On these benchmarks, each medium won only its own task: a 17-second zero-weight phrase index beat fine-tuning on unseen textbooks and improved `GPT-2` without changing a single weight, 15 lines of exact fraction code rescued `GPT-2` from zero right on two-digit fraction problems, and neural weights stayed necessary whenever the right clue sat earlier in the sentence or depended on unfamiliar words like *minuend* and *subtrahend*.

---

### Notes & References

The textbook benchmark tested unseen chapters from open `CC BY 4.0` OpenStax college courses alongside a larger mixed-genre byte table combining textbooks, nineteenth-century science books, and short stories. The arithmetic tests used twelve fraction questions from Leonhard Euler's 1828 *Elements of Algebra* ([Internet Archive `elementsofalgebr00eule`](https://archive.org/details/elementsofalgebr00eule)) and fresh two-fraction word problems across held-out sentence templates.

- Jiacheng Liu et al., [*Infini-gram: Scaling Unbounded n-gram Language Models to a Trillion Tokens* (arXiv:2401.17377)](https://arxiv.org/abs/2401.17377)
- Zhiying Jiang et al., [*"Low-Resource" Text Classification: A Parameter-Free Classification Method with Compressors* (arXiv:2212.09410)](https://arxiv.org/abs/2212.09410)
- Luyu Gao et al., [*PAL: Program-aided Language Models* (arXiv:2211.10435)](https://arxiv.org/abs/2211.10435)
- Companion walkthroughs: [When Models Make Models](/blog/when-models-make-models/) and [Generating Model Weights from Latent Vectors](/blog/generating-model-weights-from-latent-vectors/)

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
