---
title: "Testing 'Neuralese' for Multi-Agent Token Costs: What I Measured"
description: "Measuring KV-cache handoffs vs. text relays (-38.2% tokens, -23.9% cost), why it turned out to be prefix caching, three subtle traps, and what changes at scale."
pubDate: 2026-12-11
tags: ["AI & Systems", "Python"]
---

<figure class="wsp-fig">
  <img src="/blog/kv-cache-relay-vs-neuralese/hero_kv_relay.jpg" alt="Editorial illustration of two matching cream-and-brass lighthouses exchanging a single glowing mint and gold crystal prism along a horizontal beam beneath a faint arc of scattered paper planes." />
</figure>

Multi-agent pipelines normally pass plain text between calls. A planner reads a problem and writes a sketch. Then a proposer reads the exact same problem plus that sketch and writes an answer. Across *k* agents, you re-tokenize and re-prefill the shared prompt *k* times.

I tested whether passing the planner's KV cache (`past_key_values`) straight to the proposer cuts token cost and dollar cost, and whether both paths produce the same output. People often pitch this as "neuralese."

Spoiler: **this was plain prefix caching between two calls to the same model**, not learned "neuralese." Arm B sees the same context as Arm A without re-reading the shared prefix. SGLang RadixAttention, vLLM automatic prefix caching, and cached-input pricing tiers on hosted APIs already do this.

Still, running the test turned up real numbers, a benchmark bug, a decoding trap, and a network bandwidth wall worth writing down.

## How I set up the two arms

Both arms run the same planner pass over a shared context *C* (system instructions plus theorem statement) and emit a greedy 16-token sketch *s*. Only the proposer (capped at 64 output tokens) changes.

Arm A uses a text relay: it builds `[C, assistant: s, user: boundary prompt]` from scratch and prefills every token fresh. Arm B uses a KV relay: it keeps the planner's KV cache across the longest common prefix *L* shared with Arm A, then prefills only the short boundary delta (turn close plus handoff prompt). Both decode from the same effective context under the same chat template.

I ran the harness locally on `Qwen2.5-0.5B-Instruct` and `Phi-3-mini-4k-instruct` (3.8B) across 4 toy theorem prompts and 24 `miniF2F-lean4` statements (`valid` split, `:= sorry` stripped, at most 600 chars). Both ran on CPU in fp32 because the GPU was busy and my 7B to 8B checkpoints got damaged during an earlier disk-full event. Token counts do not depend on hardware. For dollar math I used \$0.15 per million input tokens, \$0.60 per million output tokens, and \$0.00 per GB for in-process KV handoff.

## What the token meter actually showed

Here are the numbers for 24 `miniF2F` prompts on `Qwen2.5-0.5B`.

| Arm | Input tok | Output tok | Proposer re-prefill | KV payload | Cost ($) |
| --- | --- | --- | --- | --- | --- |
| Text relay | 6,132 | 1,695 | 3,545 | 0 B | 0.0019368 |
| KV relay | 3,171 | 1,663 | 584 | 72.2 MB | 0.0014735 |

Output lengths barely moved (1,695 vs. 1,663 tokens). Skipping **2,961 re-prefill tokens** cut total tokens by 38.2% and dollar cost by 23.9% compared to a no-cache text relay.

| Model | Prompts | Tokens saved | Cost saved | Total KV payload |
| --- | --- | --- | --- | --- |
| `Qwen2.5-0.5B` | 4 toy | -35.5% | -15.6% | 3.45 MB (~0.86 MB/hop) |
| `Phi-3-mini-3.8B` | 4 toy | -31.5% | -11.2% | 214.7 MB (~53.7 MB/hop) |
| `Qwen2.5-0.5B` | 24 miniF2F | -38.2% | -23.9% | 72.2 MB (~3.0 MB/hop) |

Longer prompts saved more (-23.9% vs. -15.6% at 0.5B) because they shared more prefix to skip. On Phi-3, the dollar drop lagged the token drop because the 3.8B model wrote longer replies, and output tokens cost 4× more than input tokens here.

## My first cache handoff benchmark lied to me

In version one, I passed Arm B a raw cache without matching Arm A's chat turn-close boundary. Arm B quietly ran longer and turned the whole saving into junk data. Aligning on the longest common prefix and re-prefilling the exact boundary delta fixed it. Always check that both arms see byte-identical effective prompts.

## Zero exact-string matches looked like a broken cache

Across the 24 `miniF2F` prompts, Arm A and Arm B hit **0/24 exact-string matches** and a 0.35 mean token-Jaccard. At first I thought the handoff was corrupt.

Then I checked boundary logits on 6 probes. Mean `max |Δlogit|` at the handoff sat at 2.04 × 10⁻⁵, plain float rounding noise. Greedy `argmax` matched on 6/6 probes. Comparing an incremental cache against a single-pass batched prefill gave the same downstream Jaccard drift (0.332 vs. 0.330).

The handoff matched numerically. Under greedy decoding, a 2 × 10⁻⁵ shift flips one tie-breaking token a few steps in, and the two replies split apart from there. Text equality tests decode chaos, not cache accuracy. A real verifier (like compiling Lean proofs) is the right check.

## Sending raw KV caches over a network eats the savings

In-process transfer costs \$0 per GB, so reuse wins outright. Over a network, payload size scales as `layers × kv_heads × head_dim × seq_len`. That is already ~3 MB per hop at 0.5B and ~54 MB per hop at 3.8B in full precision. On short contexts or pricey links, shipping the cache costs more than re-prefilling text. Any cross-node pitch needs that transfer break-even math.

## Prefix caching vs. true latent reasoning at scale

It helps not to lump prefix caching in with latent reasoning models like Meta's Coconut, which feed continuous hidden states back as thoughts.

| Dimension | KV-cache relay / prefix caching at scale (32B–405B) | True latent reasoning ("neuralese") at scale |
| --- | --- | --- |
| Perplexity | Unchanged (Δ ≈ 0). Exact KV reuse computes the same attention as re-prefill. | Only defined on final discrete answer tokens; latent steps emit no tokens. |
| Task accuracy | Unchanged when uncompressed. Never makes a model smarter; aggressive KV quantization or eviction can hurt exact-symbol tasks like code or Lean. | Mixed. Helps branching search tasks where continuous superposition beats linear text (Coconut jumped 77.5% → 97.0% on ProsQA), but still trails discrete CoT on exact math (34.1% vs. 42.9% on GSM8K). |
| Cost & systems scaling | Large in-cluster savings as context (16K–32K+) and hop count grow; hits a cross-node bandwidth wall (hundreds of MB to GB per hop), which is why disaggregated serving relies on NVLink/RDMA. | Potentially fewer sequential decode steps, but requires curriculum/RL training and drops human-readable intermediate traces. |

## Papers worth reading first

If you want to go deeper, these cover each layer cleanly:

- Multi-agent KV relay and latent sharing: [LatentMAS (arXiv:2511.20639)](https://arxiv.org/abs/2511.20639) ([GitHub](https://github.com/Gen-Verse/LatentMAS)), [KVCOMM (arXiv:2510.12872)](https://arxiv.org/abs/2510.12872) ([GitHub](https://github.com/FastMAS/KVCOMM)), and [Cache-to-Cache / C2C (arXiv:2510.03215)](https://arxiv.org/abs/2510.03215) ([GitHub](https://github.com/thu-nics/C2C)).
- Continuous latent reasoning: [Coconut (arXiv:2412.06769)](https://arxiv.org/abs/2412.06769) (97.0% vs. 77.5% on ProsQA; 34.1% vs. 42.9% on GSM8K).
- KV compression and streaming: [KVQuant (arXiv:2401.18079)](https://arxiv.org/abs/2401.18079), [KIVI (arXiv:2402.02750)](https://arxiv.org/abs/2402.02750), and [CacheGen (arXiv:2310.07240)](https://arxiv.org/abs/2310.07240), all under 0.1 perplexity loss at 3 to 4 bits or adaptive bitstream compression.
- Production prefix caching and disaggregated serving: [RadixAttention / SGLang (arXiv:2312.07104)](https://arxiv.org/abs/2312.07104) and [Mooncake (arXiv:2407.00079)](https://arxiv.org/abs/2407.00079).

## What is still missing from this test

At 0.5B and 3.8B, neither arm emits compiling Lean 4 proofs reliably, so I have no task-level pass rate yet. Checking quality parity needs a 7B or larger model behind a Lean header guard and compiler.

These numbers only cover two calls to the same base model. Cross-model KV handoffs need trained projection layers and belong in a separate test. And claiming continuous latent thoughts beat text chain-of-thought requires training with hidden-state feedback, then beating both text CoT and a learned pause-token control on held-out tasks.

Turn on prefix caching if your stack re-prefills shared prompts on every hop. Watch the cross-node bandwidth bill, and call it what it is.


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
</style>
