---
title: "Testing 'Neuralese' for Multi-Agent Token Costs: What I Measured"
description: "Sharing a model's cache between two calls saves tokens and cost, yet turns out to be ordinary prefix caching rather than a secret neural language."
summary: "Sharing a model's reading cache between two calls to the same model on 24 miniF2F Lean 4 theorem prompts cut total tokens by roughly 38% and estimated cost by roughly 24% on Qwen2.5-0.5B-Instruct, working as standard prefix caching rather than a new language. Running the benchmark also exposed three practical catches: mismatched turn markers wiped out the savings, tiny fifth-decimal-place rounding differences made word-by-word replies diverge on all 24 prompts, and raw cache files grew from roughly 3 MB per hop at 0.5B weights to over 50 MB at 3.8B weights."
pubDate: 2026-12-11
tags: ["AI & Systems", "Python"]
---

<figure class="wsp-fig">
  <img src="/blog/kv-cache-relay-vs-neuralese/hero_kv_relay.jpg" alt="Editorial illustration of two matching cream-and-brass lighthouses exchanging a single glowing mint and gold crystal prism along a horizontal beam beneath a faint arc of scattered paper planes." />
</figure>

Multi-agent setups normally pass plain text between calls. One model reads a problem and writes a rough sketch. A second call reads the exact same problem plus that sketch and writes the final answer. Across several handoffs, the system keeps paying to re-read the same opening pages over and over.

People sometimes pitch handing over a model's internal cache directly between calls as a shortcut called "neuralese." I tested whether that cuts token usage and cost, and whether both paths still produce the same answer.

Spoiler: **sharing a cache between two calls to the same model is ordinary prefix caching**, already built into serving tools like SGLang and vLLM as well as cached-input pricing tiers on hosted APIs.

Running the test still exposed three practical traps worth writing down: a prompt-boundary bug, surprising text drift from tiny rounding noise, and a network transfer wall once models grow larger.

## How the head-to-head test worked

Both setups ran the same opening call over a shared prompt (instructions plus a theorem statement) to produce a short sixteen-token sketch. Only the second call changed, capped at sixty-four output tokens.

In the text relay, the second call started completely fresh and re-read the whole prompt plus the sketch. In the cache relay, the second call kept the saved reading state across the shared opening text and processed only the short bridge separating the two turns.

I ran the comparison locally on two small open models (`Qwen2.5-0.5B-Instruct` and `Phi-3-mini-4k-instruct`) using four toy prompts and twenty-four short Lean 4 theorem statements from `miniF2F`. Both models ran on CPU because the graphics card was busy; token counts do not depend on hardware. Dollar estimates used simple sample rates where output tokens cost four times more than input tokens, with zero transfer charge inside one machine.

<figure class="wsp-fig">
  <img src="/blog/kv-cache-relay-vs-neuralese/art_bookmark_vs_thoughts.jpg" alt="Editorial illustration comparing three modes left to right: two heavy open books re-reading from page one, a glowing mint bookmark bridging cleanly to a slim leaflet, and a translucent sphere holding faint swirling mist threads." loading="lazy" />
  <figcaption>Three distinct ideas that often get blended together: re-reading the shared prompt from scratch (left), bookmarking the shared prefix between calls to the same model (center), and feeding continuous hidden thoughts back inside a model (right).</figcaption>
</figure>

## What the token meter actually dropped

On the twenty-four theorem prompts with the smaller model, both paths wrote roughly the same amount of new output text. Skipping nearly three thousand repeated input tokens cut total token volume by almost two-fifths (about thirty-eight percent) and lowered estimated cost by roughly a quarter (about twenty-four percent).

Longer shared prompts produced bigger savings because there was more opening text to skip. Toy prompts saved less on both models. On the larger 3.8-billion-weight model, dollar savings lagged behind token savings because it wrote longer replies, and output tokens made up a bigger slice of the bill.

## Three surprises hidden behind the token savings

In the very first draft of the benchmark, the cache relay skipped matching the exact turn-ending markers separating the planner's message from the next user prompt. Without that alignment, the second call quietly rambled longer and wiped out the savings. Aligning on the longest shared opening and processing the exact bridge fixed it. Always verify both sides read identical effective prompts.

Second, across all twenty-four theorem prompts, **zero outputs matched word for word** between the two paths. That initially looked like a broken cache. Checking the raw next-word scores right at the handoff cleared it up: both paths agreed to roughly the fifth decimal place, matching the tiny drift you expect from ordinary floating-point rounding. Under greedy word-by-word picking, that minuscule nudge flips one close tie a few words in, and from there the two replies diverge. Comparing exact strings measures decoding sensitivity rather than cache correctness; a real checker such as a proof compiler belongs in that seat.

Third, in-process reuse costs nothing to transfer, whereas shipping a raw cache across a network scales up quickly with model depth and prompt length. Even at full precision, those short prompts meant roughly three megabytes per hop on the half-billion model and more than fifty megabytes per hop on the 3.8-billion model. On short prompts or slower links, shipping the cache across machines can cost more than just sending text and letting the receiver re-read it.

## Prefix caching is not hidden-thought reasoning

It helps to keep bookmarking separate from true latent reasoning systems like Meta's *Coconut*, which feed a model's internal states straight back in as silent thinking steps instead of words.

Uncompressed prefix caching never changes a model's intelligence. It computes the same math faster by skipping repeated reading, though shrinking the cache too aggressively can hurt exact-symbol tasks such as code or proofs.

True hidden-thought reasoning tries something completely different. Published results on *Coconut* showed big gains on branching search puzzles (*ProsQA*) while still trailing plain step-by-step text reasoning on exact arithmetic (*GSM8K*). It can also shrink sequential steps once specially trained, at the cost of removing human-readable intermediate notes.

## Papers worth reading first

- Multi-agent cache sharing: [LatentMAS (arXiv:2511.20639)](https://arxiv.org/abs/2511.20639) ([GitHub](https://github.com/Gen-Verse/LatentMAS)), [KVCOMM (arXiv:2510.12872)](https://arxiv.org/abs/2510.12872) ([GitHub](https://github.com/FastMAS/KVCOMM)), and [Cache-to-Cache / C2C (arXiv:2510.03215)](https://arxiv.org/abs/2510.03215) ([GitHub](https://github.com/thu-nics/C2C)).
- Continuous latent reasoning: [Coconut (arXiv:2412.06769)](https://arxiv.org/abs/2412.06769).
- Cache compression and streaming: [KVQuant (arXiv:2401.18079)](https://arxiv.org/abs/2401.18079), [KIVI (arXiv:2402.02750)](https://arxiv.org/abs/2402.02750), and [CacheGen (arXiv:2310.07240)](https://arxiv.org/abs/2310.07240).
- Production prefix caching and serving: [RadixAttention / SGLang (arXiv:2312.07104)](https://arxiv.org/abs/2312.07104) and [Mooncake (arXiv:2407.00079)](https://arxiv.org/abs/2407.00079).

## What this test leaves open

Small models at this size rarely write compiling Lean 4 proofs reliably, so there is no proof pass-rate check yet; verifying answer quality end to end takes a larger model behind a compiler. These runs also cover two calls to the exact same model. Sharing caches between *different* model families needs trained bridge layers and belongs in a separate experiment.

Turn on prefix caching whenever a pipeline re-reads shared prompts across steps, budget for network bandwidth before moving caches between machines, and name it plainly.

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
