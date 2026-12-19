---
title: "Programming Neural Weights: Zero-Gradient Policies, Raw .safetensors Auditing, and Single-Bit Merkle Verification"
description: "How to program a 1,158-parameter standalone neural network directly into float32 weights (0 gradient steps, 3.71 ms), benchmark its layout generalization against a 120x larger SGD-trained CNN, inspect raw .safetensors binaries without pickle, test modular weight edits, and avoid an IEEE-754 1-ULP rounding trap in cryptographic weight verification."
pubDate: 2026-12-18
tags: ["AI & Systems", "Security", "Python"]
---

Most neural networks are treated as opaque blobs of floating-point numbers produced by thousands of steps of gradient descent. Even on a small 2D grid task, training a standard convolutional policy produces a dense cloud of 100,000+ correlated parameters that often breaks the moment the map layout changes.

Neural network architectures themselves, however, are just parameterized tensor programs. When a problem has known spatial or safety structure—routing, barrier constraints, state transitions, and action gating—you don't always have to *train* weights by gradient descent. You can **program neural weights directly**: compiling explicit rules into standard matrix and convolution layers that execute as pure forward passes.

To test how far direct weight programming goes in practice, I constructed a standalone **`1,158`-parameter `float32` neural network** (`4.5 KB`, `0` gradient steps, built in `3.71 ms`) and audited its `.safetensors` checkpoint from raw bytes down to individual IEEE-754 mantissa bits.

This post covers two things:

1. **Programmed weights vs. gradient-trained weights under layout shift** — running the `1,158`-weight network as pure tensor forward passes in PyTorch and browser JavaScript against a `120×` larger Adam-trained 2D CNN when target positions move, patrol routes reverse, and a second moving hazard is introduced zero-shot.
2. **A practical guide to auditing `.safetensors` checkpoints** — parsing headers safely without `pickle`, reading sparsity and magnitude tiers, inspecting forward-pass telemetry, verifying modularity via direct weight edits, and avoiding an IEEE-754 `float32` `1-ULP` rounding trap when testing cryptographic model verification.

## 1. Pure forward-pass execution in a 2D routing-and-avoidance testbed

As a concrete visual testbed, we use a turn-based 2D grid game where an agent must collect sequential targets and return home while avoiding moving patrol hazards (*Midnight Snack* for a single adaptive hazard; *Dawn Patrol* for two simultaneous hazards under a strict 52-turn deadline).

Both browser recordings below run the exact `1,158` `float32` weights exported from PyTorch (`0.0` max logit difference between PyTorch and browser JS across all `140` starting logits, `~10.9 ms/turn`). There is no external search loop, no BFS solver at runtime, and no lookup table—every turn is a single raw tensor forward pass emitting five action logits (`North, East, South, West, Wait`).

### Single moving hazard + adaptive counter-patrol (36 turns, exact shortest path)

<figure class="wsp-fig">
  <img src="/blog/reading-a-printed-neural-network/midnight_snack_live_play.gif" alt="Live browser recording of the 1,158-weight programmed neural network solving Episode 1 in 36 optimal turns and adapting to a counter-patrol on Episode 2" loading="lazy" />
  <figcaption>The golden-teal overlay visualizes the network's internal value wave routing around the red hazard sweep zone, while the bottom HUD plots all 5 output logits (<code>North, East, South, West, Wait</code>) and red <code>GATE</code> blocks. After an optimal 36-turn run, the environment deploys a counter-patrol across the previous route on the next episode.</figcaption>
</figure>

### Zero-shot transfer to dual moving hazards (same 1,158 weights, 16 turns to spare)

<figure class="wsp-fig">
  <img src="/blog/reading-a-printed-neural-network/dawn_patrol_live_play.gif" alt="Live browser recording of the exact same 1,158-weight programmed neural network solving an unseen dual-hazard scenario in 36 turns with 16 turns to spare" loading="lazy" />
  <figcaption>Without modifying a single weight, the same <code>4.5 KB</code> network transfers zero-shot to a dual-hazard layout under a 52-turn deadline and finishes in 36 turns (<strong>16 turns to spare</strong>).</figcaption>
</figure>

<div class="wsp-trio">
  <figure class="wsp-fig">
    <img src="/blog/reading-a-printed-neural-network/shot_02_midnight_dodge.png" alt="Mid-run hazard avoidance with active GATE flags on the 5-action logits HUD" loading="lazy" />
    <figcaption>Hazard gating in action: <code>North = 76.00</code> selected while unsafe adjacent moves are clamped by the safety gate.</figcaption>
  </figure>
  <figure class="wsp-fig">
    <img src="/blog/reading-a-printed-neural-network/shot_03_midnight_win_vesper.png" alt="Episode 1 completion summary showing the adaptive counter-patrol route shift for Episode 2" loading="lazy" />
    <figcaption>Adaptive shift: after a 36-turn run, the environment updates the patrol route to block the prior path.</figcaption>
  </figure>
  <figure class="wsp-fig">
    <img src="/blog/reading-a-printed-neural-network/shot_05_dawn_patrol_dual_vacuum.png" alt="Zero-shot dual-hazard run navigating between two simultaneous patrol zones with 16 spare turns" loading="lazy" />
    <figcaption>Zero-shot dual hazards: navigating two simultaneous sweep zones with <code>16 spare</code> turns remaining.</figcaption>
  </figure>
</div>

## 2. Benchmark: Programmed weights vs. a 120× larger gradient-trained CNN

To test generalization under distribution shift, we trained a standard **`139,285`-parameter 2D CNN** (`740` Adam steps, `19.4 s`) via supervised imitation on exact optimal trajectories from **Layout A** (single hazard), then evaluated both models on held-out **Layout B** (reversed patrol routes and relocated targets) and the unseen **dual-hazard mode** (*Dawn Patrol*):

| Model | Params | Grad steps | Build / train time | Layout A (8) | Held-out Layout B (8) | Unseen Dual-Hazard (12) | 20-Episode Adaptive Runs | Exact shortest path |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **Programmed Weight Network** | **1,158** | **0** | **3.71 ms** | **8/8 (100%)** | **8/8 (100%)** | **12/12 (100%)** | **20/20 + 20/20** | **28/28 (0 extra turns)** |
| Gradient-Trained 2D CNN (Adam on Layout A) | 139,285 | 740 | 19,402 ms | 8/8 (100%) | 0/8 (0%) | 2/12 (17%) | — | 9/28 |
| Random-Safe Baseline | 0 | 0 | 0 ms | 0/8 | 0/8 | 0/12 | — | 0/28 |

<figure class="wsp-fig">
  <img src="/blog/reading-a-printed-neural-network/fig1_generalization_benchmark.png" alt="Benchmark comparing the 1,158-weight programmed network against a 120x larger Adam-trained CNN across Layout A, held-out Layout B, and unseen dual-hazard episodes" loading="lazy" />
  <figcaption><strong>Figure 1:</strong> Layout generalization and log-scale parameter/compute cost comparing the <code>1,158</code>-parameter programmed network against a <code>120×</code> larger Adam-trained 2D CNN across training Layout A, held-out Layout B, unseen dual-hazard runs, and 20-episode adaptive counter-patrol sequences.</figcaption>
</figure>

The gradient-trained CNN fits Layout A cleanly (`8/8`), then collapses to `0/8` when patrol directions reverse and targets move (`Layout B`), and scores `2/12` when a second hazard appears. Because the programmed network encodes spatial propagation and local hazard constraints directly in its weights rather than memorizing coordinate correlations, it holds **`100%` exact shortest-path optimality** across all `28` benchmark episodes and `40/40` adaptive counter-patrol episodes.

## 3. Auditing raw neural network weights like a binary artifact

Whether a checkpoint was programmed directly or trained with SGD, you can inspect it with the same discipline you would bring to an executable binary. Below is a five-step workflow for auditing any `.safetensors` model file.

### Step 1 — Parse `.safetensors` headers safely (no `pickle` execution)

Legacy PyTorch `.pt` and `.pth` checkpoints wrap tensors inside Python `pickle` streams, which can execute arbitrary code at load time before you ever inspect a single parameter. By contrast, `.safetensors` uses a flat, non-executable binary layout:

1. **First 8 bytes:** little-endian `uint64` header length `N`.
2. **Next `N` bytes:** UTF-8 JSON mapping each tensor name to `dtype`, `shape`, and `[start, end]` byte offsets.
3. **Remaining bytes:** contiguous raw IEEE-754 tensor bytes.

You can audit any `.safetensors` checkpoint using only the Python standard library—with zero ML frameworks imported:

```python
import json, struct
from pathlib import Path

def inspect_safetensors_header(path: Path) -> None:
    data = path.read_bytes()
    header_len = struct.unpack("<Q", data[:8])[0]
    header = json.loads(data[8 : 8 + header_len].decode("utf-8"))
    total_params = 0
    for name, meta in sorted(header.items()):
        if name == "__metadata__":
            continue
        shape = meta["shape"]
        n = 1
        for dim in shape:
            n *= dim
        total_params += n
        lo, hi = meta["data_offsets"]
        print(f"{name:24s} dtype={meta['dtype']:4s} shape={str(shape):16s} bytes={hi - lo}")
    print(f"Total parameters: {total_params:,} ({len(data) - 8 - header_len:,} raw weight bytes)")
```

For our `1,158`-parameter network, the entire raw `float32` payload on disk is **`4,632` bytes** (`1,158 × 4` bytes).

### Step 2 — Compare sparsity and magnitude distributions

Unpacking the raw `float32` payload (`struct.unpack("<" + "f" * n, raw_bytes)`) and plotting log-magnitudes immediately distinguishes a gradient-trained checkpoint from a programmed one:

- **Dense SGD checkpoint (`139,285`-param Adam CNN):** `139,284` of `139,285` weights are non-zero (`0.0%` sparse). Magnitudes smear into a continuous bell curve centered around `10⁻²–10⁻¹` because gradient descent distributes weak correlations across every available weight.
- **Programmed checkpoint (`1,158` params):** **`78.5%` exact zeros** (`909` zeros, leaving only **`249` active non-zero weights**). Those `249` weights cluster into three discrete functional tiers: **`~10⁰`** (spatial routing and step accounting), **`~10²`** (walls and target signals), and **`~10³`** (hard readout clamps for unsafe moves).

<figure class="wsp-fig">
  <img src="/blog/reading-a-printed-neural-network/fig2_reading_weights_guide.png" alt="Weight magnitude distributions comparing dense SGD weights against 78.5% sparse functional tiers, alongside the safetensors binary layout and IEEE-754 float32 bit breakdown" loading="lazy" />
  <figcaption><strong>Figure 2:</strong> Active weight distributions across log-magnitude bins comparing the Adam CNN's continuous cloud against the programmed network's three discrete tiers (left), alongside the non-executable <code>.safetensors</code> byte layout and IEEE-754 <code>float32</code> 1-ULP structure (right).</figcaption>
</figure>

### Step 3 — Inspect runtime forward-pass telemetry (not just aggregate accuracy)

Aggregate win rates hide *how* a policy makes decisions under contention. Recording per-turn activations and readout logits exposes whether internal layers behave as designed.

On two high-contention episodes—a 41-turn single-hazard episode (`eastBoxB`: `1` strategic `Wait`, `43` gated candidate actions) and a 42-turn dual-hazard episode (`rightB`: `2` strategic `Waits`, `49` gated candidate actions)—three clean signals appear directly in the forward pass:

1. **Monotonic value progression:** the top-layer value activation increases linearly by `+1.0` per step toward completion (`59 → 100` and `58 → 100`).
2. **Explicit hazard gating:** red bars count how many of the `5` actions are clamped by the safety layer on each turn (spiking to `3/5` blocked actions whenever moving hazards sweep adjacent cells).
3. **Readout margin separation:** the blue curve tracks the logit gap between the best safe action and the runner-up safe action, showing that `Wait` (red diamonds) is chosen specifically on turns where stepping forward is gated out.

<figure class="wsp-fig">
  <img src="/blog/reading-a-printed-neural-network/fig3_neural_trajectory_wsp.png" alt="Turn-by-turn neural activation trajectories, safety gate counts, and top-1 vs runner-up logit margins across single-hazard and dual-hazard episodes" loading="lazy" />
  <figcaption><strong>Figure 3:</strong> Turn-by-turn value activations paired with blocked-action counts and top-1 vs. runner-up safe logit margins on tight single-hazard (<code>eastBoxB</code>) and dual-hazard (<code>rightB</code>) episodes.</figcaption>
</figure>

### Step 4 — Verify modularity with direct weight edits

In an opaque gradient-trained model, modifying a handful of weights usually degrades unrelated behaviors unpredictably because features are entangled across layers. In a programmed weight layout, subsystems occupy distinct parameter slices, so editing specific tensors in the `.safetensors` file produces clean, predictable unit-test behavior:

| Direct `.safetensors` edit | Params modified | Single-Hazard (16) | Dual-Hazard (12) | Observed behavior |
| :--- | ---: | ---: | ---: | :--- |
| Baseline programmed weights | 0 | **16/16** | **12/12** | `28/28` exact shortest-path optimal |
| **Update tie-break biases** (5 readout biases) | 5 | **16/16** | **12/12** | Switches among equal-cost shortest paths (`4` turns change on Episode 1) while keeping `28/28` optimal |
| **Zero hazard-blocking weights** (13 safety weights) | 13 | 5/16 | 2/12 | Policy ignores moving hazards; succeeds only when the geometric shortest path happens not to collide |
| **Zero goal-tracking weights** (16 state weights) | 16 | 0/16 | 0/12 | Policy no longer detects final target collection and never terminates on the goal tile |

### Step 5 — Watch for the IEEE-754 `float32` 1-ULP rounding trap in cryptographic verification

While testing cryptographic integrity checks on `.safetensors` files, we ran into a subtle floating-point precision bug worth highlighting for anyone building ML artifact signing or tamper tests.

Our initial small-perturbation tamper test added `+1e-5` to the first parameter of the first sorted tensor—expecting our RFC-6962 Merkle tree verifier to reject the modified checkpoint. **Instead, the verifier passed.**

The hash verifier wasn't broken; floating-point arithmetic had silently rounded the perturbation away before writing bytes to disk. That parameter had a value near `-1000.0`, and in IEEE-754 **32-bit floating point** (`1` sign bit, `8` exponent bits, `23` mantissa bits), the spacing between adjacent representable numbers (*1 ULP*, Unit in the Last Place) around magnitude `1000.0` is:

```text
1 ULP = 2^(floor(log2(1000)) - 23) = 2^(9 - 23) = 2^-14 ≈ 6.1035 × 10^-5
```

Because `1e-5 < 0.5 × ULP`, IEEE-754 round-to-nearest-even mapped `-1000.0001 + 1e-5` back to the **exact same 32-bit word**. Zero bits changed on disk, so the SHA-256 digest was legitimately unchanged.

Testing checkpoint integrity properly requires perturbing at the bit/ULP level (`torch.nextafter(w, w + 1.0)` or flipping a bit directly) rather than adding fixed decimal epsilons like `1e-5`. Switching to a true **single-bit `1-ULP` flip** immediately invalidated the tensor's SHA-256 leaf hash and our **RFC-6962 Merkle root + Ed25519 signature** (`282e333df8a7ec0d...`), catching **`4/4` tamper tests** (1-bit weight flip, JSON metadata spoofing, unauthorized signing key, and loader model-pin mismatch).

## Interactive IEEE-754 `float32` bit & SHA-256 inspector

Click any bit below—or compare **`Try +1e-5 (rounding test)`** against **`Flip 1-ULP LSB bit`**—to watch a fixed decimal perturbation round to zero changed bits while a 1-ULP mantissa flip immediately changes the little-endian `float32` SHA-256 digest:

<div id="f32-lab">
  <div class="fl-controls">
    <input id="f32-input" type="text" value="-1000.0001" spellcheck="false" autocomplete="off" aria-label="Float32 weight value" />
    <button type="button" id="btn-add-1e5">Try +1e-5 (rounding test)</button>
    <button type="button" id="btn-flip-ulp" class="fl-primary">Flip 1-ULP LSB bit</button>
    <button type="button" id="btn-reset">Reset</button>
  </div>
  <div id="f32-bits" class="fl-bits" aria-label="IEEE-754 32-bit representation"></div>
  <div id="f32-out" class="fl-out" aria-live="polite">Loading Web Crypto SHA-256…</div>
</div>

<figure class="wsp-fig">
  <img src="/blog/reading-a-printed-neural-network/fig4_weight_surgery_and_merkle.png" alt="Modular weight-edit benchmark outcomes and additive Gaussian weight-noise cliff compared against the 1-ULP Merkle verification boundary" loading="lazy" />
  <figcaption><strong>Figure 4:</strong> Modular weight-edit outcomes (left) and additive Gaussian noise across all <code>1,158</code> parameters (right), showing a sharp behavioral breakdown cliff between <code>σ = 10⁻⁴</code> (100% optimal) and <code>σ = 10⁻³</code> (0%)—orders of magnitude wider than the single-bit <code>1-ULP</code> RFC-6962 Merkle + Ed25519 verification gate.</figcaption>
</figure>

## 4. Scope and practical takeaways

Programming neural weights is obviously not a replacement for gradient descent on unstructured natural language, raw pixels, or unknown dynamics where you don't have an explicit structural model to compile.

Where it shines—and what this exercise makes concrete—is at the boundary between deterministic algorithms and neural runtimes:

- **Standard tensor layers can execute exact, compact programs:** `1,158` `float32` parameters (`4.5 KB`, `78.5%` sparse, `0` training steps) run identically in PyTorch and browser JS while generalizing across layout shifts that break a `120×` larger imitation-trained CNN.
- **Modularity is a weight-layout property:** When routing, goal state, and safety clamps occupy distinct weight slices and magnitude tiers, you can inspect and unit-test each slice directly inside `.safetensors` without retraining.
- **Integrity tests on `float32` weights must operate in ULPs or raw bits, not fixed decimal epsilons:** Around magnitude `10³`, perturbations smaller than `~3.05 × 10⁻⁵` (`0.5 ULP`) evaporate into IEEE-754 rounding before a cryptographic hash ever sees them.

## Companion CLI tool: `safetensors-audit`

The `.safetensors` inspector, layer-by-layer diff, `1-ULP` bit-flip check, and RFC 6962 Merkle + Ed25519 receipt verifier from this post are packaged as a standalone Python library and CLI (**zero PyTorch dependency**):

- **Source & quickstart:** [github.com/CharlesMcGowen/safetensors-audit](https://github.com/CharlesMcGowen/safetensors-audit)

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
  .wsp-trio {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: .85rem;
    margin: 1.2rem 0 1.6rem;
  }
  .wsp-trio .wsp-fig { margin: 0; padding: .55rem; }
  @media (max-width: 700px) {
    .wsp-trio { grid-template-columns: 1fr; }
  }
  #f32-lab {
    background: var(--bg-card);
    border: 1px solid var(--border);
    border-radius: var(--radius);
    padding: 1.1rem 1.2rem;
    margin: 1.1rem 0 1.8rem;
  }
  #f32-lab .fl-controls {
    display: flex;
    flex-wrap: wrap;
    gap: .55rem;
    align-items: center;
  }
  #f32-lab input {
    background: var(--bg-elev);
    color: var(--text);
    border: 1px solid var(--border);
    border-radius: 7px;
    padding: .45rem .65rem;
    font: 600 .95rem/1.3 ui-monospace, SFMono-Regular, Consolas, monospace;
    width: 165px;
  }
  #f32-lab button {
    font: 600 .84rem/1.2 system-ui, sans-serif;
    padding: .48rem .8rem;
    border-radius: 7px;
    border: 1px solid var(--border);
    background: var(--bg-elev);
    color: var(--text);
    cursor: pointer;
  }
  #f32-lab button:hover { border-color: var(--brass); background: var(--bg-card-hover); }
  #f32-lab button.fl-primary {
    background: var(--accent);
    color: var(--accent-fg);
    border-color: var(--accent);
  }
  #f32-lab .fl-bits {
    display: flex;
    flex-wrap: wrap;
    gap: 2px;
    margin: .9rem 0;
    font: 700 .8rem/1 ui-monospace, SFMono-Regular, Consolas, monospace;
  }
  #f32-lab .bit {
    width: 22px;
    height: 26px;
    display: grid;
    place-items: center;
    border-radius: 4px;
    cursor: pointer;
    user-select: none;
    border: 1px solid transparent;
  }
  #f32-lab .bit.s { background: #4b233a; color: #ffada1; border-color: #8f4362; }
  #f32-lab .bit.e { background: #262b54; color: #b9d1ff; border-color: #4f599e; }
  #f32-lab .bit.m { background: #143d40; color: #80f2db; border-color: #35767b; }
  #f32-lab .bit.changed { outline: 2px solid var(--accent); transform: translateY(-2px); }
  #f32-lab .fl-out {
    padding: .75rem .95rem;
    background: var(--bg-elev);
    border-left: 3px solid var(--brass);
    border-radius: 0 7px 7px 0;
    font: .84rem/1.6 ui-monospace, SFMono-Regular, Consolas, monospace;
    color: var(--muted);
    word-break: break-all;
  }
  #f32-lab .fl-out strong { color: var(--text); }
  #f32-lab .fl-ok { color: var(--link); font-weight: 700; }
  #f32-lab .fl-warn { color: var(--offsec); font-weight: 700; }
</style>

<script>
  (() => {
    const inp = document.getElementById("f32-input");
    const bitsRow = document.getElementById("f32-bits");
    const out = document.getElementById("f32-out");
    if (!inp || !bitsRow || !out) return;

    const buf = new ArrayBuffer(4);
    const view = new DataView(buf);
    const f32ToU32 = (x) => { view.setFloat32(0, x, false); return view.getUint32(0, false); };
    const u32ToF32 = (u) => { view.setUint32(0, u >>> 0, false); return view.getFloat32(0, false); };
    const u32ToBits = (u) => (u >>> 0).toString(2).padStart(32, "0");

    async function sha256Hex(u) {
      const b = new ArrayBuffer(4);
      new DataView(b).setUint32(0, u >>> 0, true);
      if (window.crypto && crypto.subtle) {
        const digest = await crypto.subtle.digest("SHA-256", b);
        return Array.from(new Uint8Array(digest)).map((x) => x.toString(16).padStart(2, "0")).join("");
      }
      return "requires-https-for-web-crypto";
    }

    let baseU32 = f32ToU32(-1000.0001);
    let curU32 = baseU32;
    let lastAction = "Loaded baseline float32 weight";

    async function render() {
      const curVal = u32ToF32(curU32);
      const bits = u32ToBits(curU32);
      const baseBits = u32ToBits(baseU32);
      const ulp = Math.abs(u32ToF32((curU32 ^ 1) >>> 0) - curVal);
      const [hBase, hCur] = await Promise.all([sha256Hex(baseU32), sha256Hex(curU32)]);

      bitsRow.replaceChildren();
      for (let i = 0; i < 32; i++) {
        const el = document.createElement("span");
        el.className = "bit " + (i === 0 ? "s" : i < 9 ? "e" : "m") + (bits[i] !== baseBits[i] ? " changed" : "");
        el.textContent = bits[i];
        el.title = (i === 0 ? "Sign" : i < 9 ? `Exponent bit ${8 - i}` : `Mantissa bit ${31 - i}`) + " (click to flip)";
        el.onclick = () => {
          curU32 = (curU32 ^ (1 << (31 - i))) >>> 0;
          inp.value = String(u32ToF32(curU32));
          lastAction = `Flipped bit ${i} (${i === 0 ? "Sign" : i < 9 ? "Exponent" : "Mantissa"})`;
          render();
        };
        bitsRow.appendChild(el);
      }

      const diff = [...bits].filter((b, i) => b !== baseBits[i]).length;
      const verdict = diff === 0
        ? '<span class="fl-ok">IDENTICAL 32 BITS -> Merkle leaf hash UNCHANGED</span>'
        : `<span class="fl-warn">${diff} BIT(S) CHANGED -> Merkle leaf hash MISMATCH (Rejected by Ed25519 loader)</span>`;

      out.innerHTML =
        `<div><strong>Action:</strong> ${lastAction}</div>` +
        `<div><strong>Float32 value:</strong> ${curVal.toPrecision(9)} &middot; <strong>1-ULP here:</strong> ${ulp.toExponential(4)}</div>` +
        `<div><strong>Baseline SHA-256 (LE F32):</strong> ${hBase.slice(0, 32)}…</div>` +
        `<div><strong>Current  SHA-256 (LE F32):</strong> ${hCur.slice(0, 32)}…</div>` +
        `<div>${verdict}</div>`;
    }

    inp.onchange = () => {
      const v = Number(inp.value);
      if (!Number.isFinite(v)) return;
      baseU32 = f32ToU32(v);
      curU32 = baseU32;
      lastAction = "Set new baseline float32 weight";
      render();
    };
    document.getElementById("btn-add-1e5").onclick = () => {
      curU32 = f32ToU32(u32ToF32(baseU32) + 1e-5);
      inp.value = String(u32ToF32(curU32));
      lastAction = "Added +1e-5 to baseline in float32";
      render();
    };
    document.getElementById("btn-flip-ulp").onclick = () => {
      curU32 = (baseU32 ^ 1) >>> 0;
      inp.value = String(u32ToF32(curU32));
      lastAction = "Flipped 1-ULP least-significant mantissa bit";
      render();
    };
    document.getElementById("btn-reset").onclick = () => {
      baseU32 = f32ToU32(-1000.0001);
      curU32 = baseU32;
      inp.value = "-1000.0001";
      lastAction = "Reset to -1000.0001";
      render();
    };
    render();
  })();
</script>
