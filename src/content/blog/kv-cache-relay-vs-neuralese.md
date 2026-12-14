---
title: "Testing 'Neuralese' for Multi-Agent Token Costs: What I Measured"
description: "Measuring KV-cache handoffs vs. text relays (-38.2% tokens, -23.9% cost), why it turned out to be prefix caching, three subtle traps, and what changes at scale."
pubDate: 2026-12-11
tags: ["AI & Systems", "Python"]
---

Multi-agent LLM pipelines usually talk to each other in plain text. A planner reads a problem and writes a sketch; a proposer reads the **exact same problem** plus the planner's sketch and writes an answer. In a *k*-agent chain, the shared prompt gets re-tokenized and **re-prefilled** *k* times.

I set out to test whether handing the upstream agent's attention KV cache (`past_key_values`) straight to the downstream agent — often pitched as "neuralese" — cuts token and dollar cost, and whether the cheaper path computes the same answer.

Short version up front:

> **What this experiment measured is prefix / KV-cache reuse between two calls to the same base model — not learned "neuralese."** Arm B receives the exact same information as Arm A, just without re-reading the shared prompt. Production serving stacks already do this automatically (SGLang RadixAttention, vLLM automatic prefix caching, and discounted cached-input tiers on hosted APIs).

Calling that out matters. A lot of AI write-ups dress up standard systems mechanics as a new capability. Even after stripping away the hype, though, running the measurement harness surfaced concrete numbers, a sneaky benchmark bug, a decoding trap, and clear scaling limits that are worth documenting.

## The setup (apples-to-apples)

Both arms run the same **planner** pass on a shared context *C* (system instructions + theorem statement) and emit a short 16-token sketch *s* with greedy decoding. Only the **proposer** (capped at 64 output tokens) differs:

- **Arm A (text relay):** formats `[C, assistant: s, user: boundary prompt]` from scratch and prefills the entire sequence as fresh input tokens.
- **Arm B (KV relay):** reuses the planner's KV cache across the longest common prefix *L* with Arm A's prompt, then prefills only the small boundary delta (turn close + short handoff prompt).

Both arms therefore decode from the **exact same effective context** and terminate under the same chat template.

I ran the harness locally on two intact models — `Qwen2.5-0.5B-Instruct` and `Phi-3-mini-4k-instruct` (3.8B) — across 4 toy theorem prompts and 24 `miniF2F-lean4` statements (`valid` split, `:= sorry` stripped, <=600 chars). Runs executed on CPU in fp32 because the lab GPU was busy and my 7–8B checkpoints were damaged by an earlier disk-full event; token counts and token-priced dollars are hardware-independent. Pricing uses `$0.15 / Mtok` input, `$0.60 / Mtok` output, and `$0.00 / GB` for in-process KV handoff.

## Measured cost savings

On **24 miniF2F prompts (`Qwen2.5-0.5B`)**:

| Arm | Input tok | Output tok | Proposer re-prefill | KV payload | Cost ($) |
| --- | --- | --- | --- | --- | --- |
| Text relay | 6,132 | 1,695 | 3,545 | 0 B | 0.0019368 |
| **KV relay** | **3,171** | **1,663** | **584** | 72.2 MB | **0.0014735** |

Output lengths stayed virtually identical (`1,695` vs. `1,663` tokens), while avoiding **2,961 re-prefill tokens** — a **-38.2% total token reduction** and **-23.9% dollar cost reduction** against a no-caching text relay.

Across both models and prompt sets:

| Model | Prompts | Tokens saved | Cost saved | Total KV payload |
| --- | --- | --- | --- | --- |
| `Qwen2.5-0.5B` | 4 toy | -35.5% | **-15.6%** | 3.45 MB (~0.86 MB/hop) |
| `Phi-3-mini-3.8B` | 4 toy | -31.5% | **-11.2%** | 214.7 MB (~53.7 MB/hop) |
| `Qwen2.5-0.5B` | 24 miniF2F | -38.2% | **-23.9%** | 72.2 MB (~3.0 MB/hop) |

Longer prompts saved more (`-23.9%` vs. `-15.6%` at 0.5B) because there is more shared context to skip. On Phi-3, the dollar percentage was smaller than the token percentage because the 3.8B model emitted more output tokens, and output tokens cost 4x input tokens on this price sheet.

## Three engineering traps that showed up

### 1. Unmatched turn templates fake the numbers
My first version handed Arm B a raw cache without matching Arm A's exact chat turn-close boundary. Arm B quietly over-generated, turning the "saving" into a benchmark artifact. Aligning on the longest common prefix and re-prefilling the exact boundary delta fixed it. If you build your own cache benchmark, verify that both arms see byte-identical effective prompts.

### 2. Greedy output matching is the wrong quality metric
Across the 24 miniF2F prompts, Arm A and Arm B had **0/24 exact-string matches** and a **0.35 mean token-Jaccard**. At first glance that looked like a broken cache handoff.

A boundary-logit diagnostic on 6 probes proved the opposite:
- Mean `max |Δlogit|` at the handoff boundary was **`2.04 × 10⁻⁵`** (floating-point rounding noise).
- Greedy `argmax` matched on **6/6 probes**.
- Comparing an incrementally built cache against a single-pass batched prefill produced the exact same downstream Jaccard (`0.332` vs. `0.330`).

The handoff is numerically exact. Under greedy decoding, a `2 × 10⁻⁵` numerical difference eventually flips one tie-breaking token a few steps later, and the two sequences branch from there. **Text-equality checks measure decode chaos, not quality.** The right check is a task-level verifier (like compiling Lean proofs).

### 3. Shipping raw KV caches over a network reverses the win
In-process (`$0 / GB`), reusing KV is pure upside. Across machines, the payload grows with `layers × kv_heads × head_dim × seq_len` — already **~3 MB/hop at 0.5B** and **~54 MB/hop at 3.8B** in full precision. At small context lengths or high network transfer costs, moving the cache costs more than re-prefilling the text. Any cross-node claim needs an explicit break-even calculation against the transfer price.

## What happens at large scale (perplexity, accuracy, and bandwidth)?

It helps to separate **prefix / KV-cache reuse** from **true latent reasoning** (models trained to feed continuous hidden states back as thoughts, such as Meta's Coconut):

| Dimension | KV-cache relay / prefix caching at scale (32B–405B) | True latent reasoning ("neuralese") at scale |
| --- | --- | --- |
| **Perplexity** | **Unchanged (Δ ≈ 0).** Exact KV reuse computes the same attention as re-prefill. | Only defined on final discrete answer tokens; latent steps emit no tokens. |
| **Task accuracy** | **Unchanged** when uncompressed. Never makes a model smarter; aggressive KV quantization/eviction can *hurt* exact-symbol tasks like code or Lean. | **Mixed.** Helps branching/search tasks where continuous superposition beats linear text (e.g., Coconut jumped 77.5% → 97.0% on ProsQA), but still trails discrete CoT on exact math (34.1% vs. 42.9% on GSM8k). |
| **Cost & systems scaling** | **Huge in-cluster savings** as context (16K–32K+) and hop count grow; **severe cross-node bandwidth wall** (hundreds of MB to GB per hop), which is why disaggregated serving relies on NVLink/RDMA. | Potentially fewer sequential decode steps, but requires expensive curriculum/RL training and sacrifices human-readable intermediate traces. |

## Prior work and further reading

If you want to build on this instead of reinventing pieces of it, several strong papers already cover the individual layers:

- **Multi-agent KV relay & latent sharing:** [LatentMAS (arXiv:2511.20639)](https://arxiv.org/abs/2511.20639) ([GitHub](https://github.com/Gen-Verse/LatentMAS)), [KVCOMM (arXiv:2510.12872)](https://arxiv.org/abs/2510.12872) ([GitHub](https://github.com/FastMAS/KVCOMM)) for training-free cross-context offset alignment, and [Cache-to-Cache / C2C (arXiv:2510.03215)](https://arxiv.org/abs/2510.03215) ([GitHub](https://github.com/thu-nics/C2C)) for trained cross-model cache fusion.
- **True continuous latent reasoning:** [Coconut (arXiv:2412.06769)](https://arxiv.org/abs/2412.06769) — the core benchmark showing latent steps winning on graph search (ProsQA: 97.0% vs. 77.5%) while trailing explicit text CoT on grade-school math (GSM8K: 34.1% vs. 42.9%).
- **KV compression & cross-node streaming:** [KVQuant (arXiv:2401.18079)](https://arxiv.org/abs/2401.18079), [KIVI (arXiv:2402.02750)](https://arxiv.org/abs/2402.02750), and [CacheGen (arXiv:2310.07240)](https://arxiv.org/abs/2310.07240) — all achieving under 0.1 perplexity degradation at 3–4 bits or adaptive bitstream compression.
- **Production prefix caching & disaggregated serving:** [RadixAttention / SGLang (arXiv:2312.07104)](https://arxiv.org/abs/2312.07104) and [Mooncake (arXiv:2407.00079)](https://arxiv.org/abs/2407.00079).

## Limitations and what comes next

- **No task-level pass rate yet:** At 0.5B and 3.8B, neither arm reliably emits compiling Lean 4 proofs, so a verifier pass rate would be ~0/0. Confirming task-level quality parity requires a >=7B model routed through a Lean header guard and compiler.
- **Same base model only:** Cross-model KV handoffs require trained projection layers and are a separate problem.
- **Latent reasoning requires training, not caching:** To test whether continuous latent thought beats text chain-of-thought on reasoning accuracy, you have to train the model with hidden-state feedback and beat **both** a text-CoT baseline and a learned pause-token compute control on held-out tasks.

If your multi-agent stack is paying to re-prefill shared context on every hop, turn on prefix caching — it is a solid, exact systems win. Just call it prefix caching, watch the cross-node bandwidth break-even, and don't confuse it with a new reasoning language.
