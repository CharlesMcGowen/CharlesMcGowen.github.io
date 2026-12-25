---
title: "Generating Model Weights from Latent Vectors: Inside a Mixture-of-Experts Weight Generator"
description: "How a Mixture-of-Experts hypernetwork turns a 64-element continuous latent vector into 86,016 GPT-2 adapter weights or an 18,596-weight standalone Transformer in milliseconds, with public .safetensors checkpoints and measured limits on Euler's 1828 Elements of Algebra."
pubDate: 2026-12-24
tags: ["AI & Systems", "Python"]
---

In OpenAI's December 23, 2026 retrospective ([*A sonnet for another machine*](https://openai.com/index/surprising-agent-behavior-in-eim1/)), an experimental lead agent and 16 subagents (`EIM-1`) exchanged roughly 15,000 plain-text messages on a shared board and ran more than 100 gradient-descent training jobs to build smaller 130,000-to-1.2-million-weight language models from their own poetry and dialogue logs.

That workflow passes human-readable text between agents and trains new models with ordinary gradient loops. Multi-agent researchers often ask whether models can instead pass continuous hidden vectors (informally nicknamed "neuralese," or **continuous latent representations** in standard machine learning terminology) and skip the training loop by emitting another model's weights directly at inference time.

An earlier benchmark ([Testing 'Neuralese' for Multi-Agent Token Costs](/blog/kv-cache-relay-vs-neuralese/)) showed that passing `past_key_values` caches between two calls to the same model is ordinary prefix caching, whereas continuous latent vectors trade exact symbol retention for compression. A second study ([When Models Make Models](/blog/when-models-make-models/)) measured single-pass weight generation from 56,128 up to 1,139,968 standalone GPT weights and 86,016-weight `GPT-2` adapters.

This walkthrough opens the Mixture-of-Experts weight generators from those experiments, links the public `.safetensors` checkpoints on Hugging Face, and tests what a 64-element latent vector preserves and loses when you feed it all 356,308 tokens of Leonhard Euler's 1828 *Elements of Algebra*.

## Public `.safetensors` checkpoints generated at inference time

Three standalone packages are staged under `CharlesMcGowen` (MIT license; Hugging Face upload pending) so you can inspect the raw `.safetensors` tensors, verify SHA-256 tamper checks, and emit fresh weights in milliseconds without running a training loop:

| Package Repository (upload pending) | Latent Input | Generator Architecture | Emitted Target Weights | Inference Latency |
|---|---|---|---|---|
| `CharlesMcGowen/latent-moe-hypernet-gpt2-lora` | 64-element document vector | `ContextEncoderJEPA` + 6-expert Top-2 `MoELoRAHypernetwork` (639,398 weights) | 86,016 `GPT-2` LoRA weights (344,064 for 4-domain orthogonal merge) | 5.04 ms CPU (55.28 ms 4-domain QR merge) |
| `CharlesMcGowen/latent-moe-micro-transformer` | 48-element episode vector | `SupportEpisodeEncoder` + 8-expert Top-2 `MoERecipeWeightGenerator` | 18,596 standalone 2-layer, 4-head Transformer weights (39 tensors) | 0.95 ms CPU |
| `CharlesMcGowen/latent-synthesized-tiny-gpt` | 8-element style vector | Flat linear hypernetwork trained on 10,000 *TinyStories* examples | 636,384 and 1,139,968 standalone causal GPT weights | 0.52 to 0.56 ms GPU (2.98 to 4.80 ms CPU) |

Every target `.safetensors` file reloads in an isolated Python process with zero hypernetwork dependencies and zero test-time backward passes.

## How six weight templates emit 86,016 LoRA weights in 5.04 ms

In a standard Mixture-of-Experts language model, a router runs at every token position and picks expert feed-forward layers to transform token activations. In `MoELoRAHypernetwork`, the Mixture-of-Experts runs **once per document pack in weight space** to assemble a weight file.

At inference time, converting reference text into an attached `GPT-2` adapter takes four tensor operations:

1. Frozen `GPT-2` reads up to 128 tokens per passage window and mean-pools the upper-block hidden states into a 768-element feature vector standardized by training-set mean and standard deviation.
2. `ContextEncoderJEPA` (116,672 weights) maps each 768-element vector through a two-layer GELU network with parameter-free output `LayerNorm` into a 64-element continuous latent vector, then averages across the support windows.
3. Inside `MoELoRAHypernetwork` (522,726 weights), a two-layer router scores 6 stored low-rank weight templates and keeps the **top 2 experts**, normalizing their two probabilities to sum to 1.
4. For each of the four target projections in blocks 10 and 11 (`attn.c_proj` and `mlp.c_proj`), the generator forms the weighted mixture of the two selected rank-8 `(A, B)` factor pairs, scales the 32 rank channels with bounded `1 + 0.5 * tanh(...)` gates predicted from the same 64-element latent vector, and writes out 86,016 `float32` weights.

Training that generator without latent regularization exposes an immediate collapse mode. When a single decoder optimizes next-token cross-entropy alone on 120 arXiv training abstracts, the reader's 64-element latent vectors crowd into a narrow cone (mean pairwise cosine 0.5936) and the emitted weight updates point in almost the same direction for every topic (cross-domain weight cosine 0.9415), spiking held-out general-English perplexity from 168.60 to 472.63.

Adding an Epps-Pulley isotropic Gaussian characteristic-function penalty (*SIGReg*, comparing 64 random 1D projections of the latent batch against a standard normal curve) together with Top-2 expert routing drops the reader's latent cone cosine to 0.0815 and drops cross-domain weight cosine to 0.2764. Pairing that generator with forward-KL replay regularization (`KL(p_base || p_adapted)` on 16 separate everyday sentences) holds general-English perplexity at 170.10 (+1.51 over unmodified `GPT-2`) while dropping unseen Lean 4 paper perplexity from 125.87 to 104.05 in 5.04 ms.

The same Mixture-of-Experts recipe emits entire standalone Transformers when every expert template shares an initialization coordinate frame. In `latent-moe-micro-transformer`, an 8-expert Top-2 generator reads a 48-element latent vector summarizing 16 noisy `V-JEPA 2` video-tubelet episodes, blends two canonical 18,596-weight Transformer templates, and adds a rank-16 residual update in 0.95 ms (153.4 times faster than 145.80 ms direct SGD), reaching 0.6830 in-distribution normalized MSE compared with 5.2147 for unaligned weight prediction.

## Reversing 356,308 tokens of Euler changed the emitted weights by 0.00000325%

Training and evaluating on five-paper arXiv packs leaves open what happens when you feed an entire book into the frozen latent reader at inference time. The Internet Archive hosts scans and OCR text for the [1828 English edition of Leonhard Euler's *Elements of Algebra*](https://archive.org/details/elementsofalgebr00eule). After whitespace normalization, the complete book tokenizes losslessly into 356,308 `GPT-2` tokens: 2,784 consecutive windows of 128 tokens, grouped into 1,392 adjacent window pairs.

Passing all 1,392 pairs through the frozen unregularized reader (`moe_unregularized_weight_generator.safetensors`) produces 1,392 latent vectors of length 64, which average into a single 64-element whole-book summary vector (`euler_book_latents.safetensors`). Feeding that 64-element vector into the 6-expert Mixture-of-Experts router selects **experts 1 and 0 with mixture weights 0.7954 and 0.2046** and emits `euler_algebra_1828_lora.safetensors` (86,016 weights). Reloading the saved `.safetensors` shard reproduces probe logits with 0.0 difference and shifts `GPT-2`'s next-token logits by up to 6.83 relative to unmodified `GPT-2`. Compared with an adapter emitted from only the first five window pairs of the book, reading all 1,392 pairs shifts the emitted weight vector by 27.4% in relative L2 norm.

Before looking at the next figure, predict what happens if you reverse the entire book from back to front (placing pair 1,392 first and pair 1 last), recompute the 64-element summary vector, and synthesize a new 86,016-weight adapter. By what percentage do the generated weights change?

**0.00000325%** (relative L2 difference 3.25 × 10⁻⁸).

Because `encode_pack` averages the 64-element pair embeddings across the pack, every chapter carries equal weight regardless of where it appears, leaving only `float32` addition-order rounding.

<figure class="wsp-fig">
  <img src="/blog/generating-model-weights-from-latent-vectors/fig1_latent_moe_pipeline_and_collapse.png" alt="Left: bar chart comparing unregularized single decoder versus SIGReg plus 6-expert Top-2 MoE on reader latent cone cosine and cross-domain emitted weight cosine. Right: log-scale horizontal bar chart on Euler's 1828 Elements of Algebra showing a 27.4% weight shift from 5 pairs to 1,392 pairs versus a 0.00000325% shift when reversing the entire book." loading="lazy" />
  <figcaption>Left: Epps-Pulley Gaussian regularization and 6-expert Top-2 routing cut latent cone cosine from 0.5936 to 0.0815 and cross-domain weight cosine from 0.9415 to 0.2764. Right: Compressing all 356,308 tokens of Euler's 1828 <em>Elements of Algebra</em> shifts the emitted weights by 27.4% compared with the first five pairs, while reversing all 1,392 pairs changes them by 3.25 × 10⁻⁸.</figcaption>
</figure>

Testing the emitted Euler adapter on 12 fraction arithmetic questions taken directly from pages 24 to 28 of *Elements of Algebra* shows the difference between domain-style adaptation and exact fact recall. When asked the 12 questions with no source passage in the prompt, unmodified `GPT-2`, the first-five-pairs adapter, and the whole-book adapter all scored **0/12 in free-form generation and 2/12 across four choices**. On `"What is 1/2 + 1/3?"`, the whole-book adapter generated `"The answer is 1/2 + 1/3"`.

Placing the relevant book section into the prompt uncovered a second data problem before any model comparison: raw Internet Archive OCR preserved **0 out of 72 stacked numeric fractions** in recognizable `numerator/denominator` form across the five sampled excerpts, holding four-choice accuracy at 1/12 for plain `GPT-2` and 2/12 with the generated adapter. Transcribing the five scanned pages accurately into slash notation raised plain `GPT-2` to 6/12 and `GPT-2` with the generated adapter to 7/12 (0/12 free-form in every condition). Because the hypernetwork was trained to reduce next-token loss across related topic abstracts, its 64-element vector shifts `GPT-2` toward mathematical phrasing without storing lookup answers to individual arithmetic exercises.

## Where a 64-element latent vector fails on "How much of A is left once B has been used?"

To test how much structured instruction a 64-element continuous latent vector actually carries between two modules, a separate experiment compared three message formats on 80 synthetic two-fraction word problems and 60 single-slot edits (20 operator flips, 20 left-fraction swaps, and 20 right-fraction swaps):

| Inter-module message format | Unseen wordings (80) | Operator edits (20) | Left-operand edits (20) | Right-operand edits (20) |
|---|---:|---:|---:|---:|
| Raw English text, parsed at receiver | 80/80 | 20/20 | 20/20 | 20/20 |
| Discrete typed message `(op, left, right)` | 80/80 | 20/20 | 20/20 | 20/20 |
| Frozen 64-element JEPA vector, nearest cosine match | 1/80 | 0/20 | 0/20 | 0/20 |

When given the exact 200 reference wordings in its lookup bank, the frozen 64-element JEPA vector matched 200/200. On new wordings of those exact same arithmetic expressions, nearest-cosine decoding recovered the operator 35/80 times, both operands 1/80 times, and the complete expression 1/80 times.

Nearest-neighbor lookup could fail even if the 64-element vector linearly encoded the operation and operand order. To separate representation loss from decoder weakness, a follow-up test extracted the two numbers in reading order (`A` and `B`), replaced them with placeholders, and trained a supervised three-way classifier (`A + B`, `A - B`, or `B - A`) on 72 phrasings (18 validation phrasings) before testing on **36 held-out wordings** (360 fresh fraction expressions per seed across seeds 11, 22, and 33).

Make one more prediction before checking the table. Does fine-tuning the pretrained document-JEPA reader beat training the exact same reader architecture from random initial weights on the 36 unseen phrasings?

| Classifier setup (36 held-out phrasings, 3 seeds) | Seed 11 | Seed 22 | Seed 33 | 3-Seed Mean |
|---|---:|---:|---:|---:|
| Frozen 64-element JEPA vector + trained classifier | 15/36 | 15/36 | 15/36 | 41.7% |
| Fine-tuned JEPA reader + trained classifier | 22/36 | 30/36 | 26/36 | 72.2% |
| Same reader architecture from random weights | 25/36 | 28/36 | 25/36 | 72.2% |
| Linear classifier directly on frozen 768-element `GPT-2` features | 29/36 | 28/36 | 27/36 | 77.8% |

**Both averaged 72.2%**, while a plain linear classifier on the uncompressed 768-element `GPT-2` features averaged 77.8%.

<figure class="wsp-fig">
  <img src="/blog/generating-model-weights-from-latent-vectors/fig2_latent_message_vs_discrete_readout.png" alt="Left: grouped bar chart comparing raw text, discrete typed messages, and frozen 64-float latent nearest-reference decoding on 80 unseen fraction wordings and 60 single-slot edits. Right: horizontal bar chart on 36 held-out A+B, A-B, and B-A phrasings showing frozen GPT-2 linear head at 77.8%, random-init reader at 72.2%, fine-tuned JEPA reader at 72.2%, and frozen JEPA vector at 41.7%." loading="lazy" />
  <figcaption>Left: Discrete text and typed messages survive all 80 unseen wordings and 60 single-slot edits, whereas nearest-cosine lookup on the frozen 64-element vector drops to 1/80. Right: Supervised fine-tuning lifts the reader from 41.7% to 72.2% on 36 held-out phrasings, tying random initialization (72.2%) and trailing a linear head on frozen <code>GPT-2</code> features (77.8%).</figcaption>
</figure>

Inspecting the 1,080 individual test predictions across the three fine-tuned JEPA runs shows exactly which part of the sentence gets lost. The reader classified addition versus subtraction in 970/1,080 cases (89.8%), yet assigned the right subtraction direction (`A - B` versus `B - A`) far less reliably: 34/36 across seeds on reversed subtractions (`"Subtract A from B"`), 25/36 on additions, and 19/36 on forward subtractions, solving all three variants of a phrasing group in only 12/36 triples. Every single fine-tuned JEPA seed misclassified *"How much of A is left once B has been used?"*

Compressing passages into a pooled 64-element continuous latent vector works well for steering a Mixture-of-Experts weight generator toward a topic's vocabulary and style in 5 ms, and fails as a substitute for discrete tokens or typed syntax when an asymmetric relation depends on exact word order.

## Running and verifying the `.safetensors` files locally

Once uploaded, you can download `CharlesMcGowen/latent-moe-hypernet-gpt2-lora` and verify in under two seconds that feeding Euler's saved 64-element book vector into the 6-expert Mixture-of-Experts hypernetwork reproduces all 86,016 weights of `euler_algebra_1828_lora.safetensors` down to the last bit:

```python
from huggingface_hub import snapshot_download
from pathlib import Path
import subprocess, sys

pkg = Path(snapshot_download("CharlesMcGowen/latent-moe-hypernet-gpt2-lora"))

# 1. Verify bit-exact 0.0-difference emission of Euler's 86,016-weight adapter from the 64-float vector
subprocess.run([sys.executable, str(pkg / "synthesize_and_infer.py"), "--verify"], check=True)

# 2. Encode new text into a 64-float vector, emit a new .safetensors LoRA in ~5 ms, and run GPT-2
subprocess.run([
    sys.executable,
    str(pkg / "synthesize_and_infer.py"),
    "--text", "Row-space Gram-Schmidt orthogonalization prevents low-rank adapters from colliding.",
    "--export-adapter", "custom_lora.safetensors",
], check=True)
```

For standalone models emitted without a pretrained backbone, `python modeling_micro_transformer.py --verify` in `CharlesMcGowen/latent-moe-micro-transformer` verifies 0.95 ms Top-2 MoE emission and single-bit SHA-256 tamper detection on the 18,596-weight Transformer, and `python infer.py --scale 1140k` in `CharlesMcGowen/latent-synthesized-tiny-gpt` samples directly from the 1,139,968-weight generated GPT checkpoint.

## References

- OpenAI (December 23, 2026), [A sonnet for another machine: A report of surprising agent behavior in EIM-1](https://openai.com/index/surprising-agent-behavior-in-eim1/)
- Companion benchmarks: [When Models Make Models: From OpenAI's EIM-1 'Daughter' to Single-Pass Weight Generation](/blog/when-models-make-models/) and [When Nine Seconds of Raw Bytes Beat Fifty Million Trained Weights](/blog/when-nine-seconds-of-bytes-beat-fifty-million-weights/)
- Prior KV-cache and latent-communication test: [Testing 'Neuralese' for Multi-Agent Token Costs: What I Measured](/blog/kv-cache-relay-vs-neuralese/)
- `.safetensors` byte-level inspection walkthrough: [Writing Neural Network Weights Directly: An Educational Walkthrough](/blog/reading-a-printed-neural-network/)
- Leonhard Euler (1828 English edition), [*Elements of Algebra* (Internet Archive `elementsofalgebr00eule`)](https://archive.org/details/elementsofalgebr00eule)
- Hao et al. (2024), [Training Large Language Models to Reason in a Continuous Latent Space / Coconut (arXiv:2412.06769)](https://arxiv.org/abs/2412.06769)
- Balestriero & LeCun (2025), [LeJEPA: Provable and Scalable Self-Supervised Learning Without the Heuristics / SIGReg (arXiv:2511.08544)](https://arxiv.org/abs/2511.08544)
- Charakorn et al. (2026), [Doc-to-LoRA: Learning to Instantly Internalize Contexts (arXiv:2602.15902)](https://arxiv.org/abs/2602.15902)
- Derehag (2026), [Doc-to-LoRA Analysis: Query Conditioning, Wrong Facts, and Distractor Interference (arXiv:2611.30825)](https://arxiv.org/abs/2611.30825)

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
