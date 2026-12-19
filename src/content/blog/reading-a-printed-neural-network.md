---
title: "Reading a Printed Neural Network: Zero-Gradient Play, Weight-Space Forensics, and Single-Bit Merkle Verification"
description: "We used Neon and our internal ORC Weight-Space Programming pipeline to print a 1,158-parameter standalone neural network (0 gradient steps, 3.71 ms) that beats Midnight Snack (16/16) and unseen dual-vacuum Dawn Patrol (12/12) — plus a practical guide to reading raw .safetensors weights, causal weight surgery, and catching a 1-ULP float32 bit flip."
pubDate: 2026-12-18
tags: ["AI & Systems", "Security", "Python"]
---

Most neural networks are opaque blobs of floating-point numbers produced by thousands of steps of gradient descent. Even on a tiny grid game, a standard convolutional policy learns a dense cloud of 100,000+ parameters that breaks the moment the map layout flips.

Inside ORC Research Lab, I teamed up with **Neon** and our internal Weight-Space Programming (WSP) pipeline to ask a different question: **what does a tiny, standalone neural network (`1,158` float32 weights, `4.5 KB`, `0` gradient steps, synthesized in `3.71 ms`) look like when you open its checkpoint and read it like a security auditor?**

This post keeps our internal synthesis recipe private, and instead focuses on two things you can inspect directly:

1. **Verified live gameplay and benchmarks** on *Sunday Paws: Midnight Snack* (single adaptive vacuum) and *Dawn Patrol* (unseen dual vacuums + 52-turn sunrise limit) against a `120×` larger gradient-trained CNN.
2. **A practical field guide to reading neural weights** — inspecting `.safetensors` safely without `pickle`, reading sparsity and magnitude tiers, verifying runtime activation waves, proving causality via zero-retrain weight surgery, and catching an IEEE-754 `float32` precision gotcha in cryptographic weight verification.

> *Local research record · December 2026 · Built with Neon inside ORC Research Lab.*

## 1. Watch the printed standalone neural model play live

Both recordings below were captured directly from a browser executing the exact `1,158` float32 weights exported from PyTorch (`0.0` max logit difference between PyTorch and browser JS across all `140` starting logits, `~10.9 ms/turn`). There is no pretrained base model, no LoRA adapter, no BFS or tree search, and no hint lookup table — just raw tensor forward passes every turn.

### Midnight Snack — Night 1 (36 turns, exact optimal) → Vesper adaptation (Night 2)

<figure class="wsp-fig">
  <img src="/blog/reading-a-printed-neural-network/midnight_snack_live_play.gif" alt="Live browser recording of the printed standalone neural network beating Midnight Snack Night 1 in 36 turns and continuing into Vesper's Night 2 counter-patrol" loading="lazy" />
  <figcaption>The golden-teal overlay shows the network's live activation wave lighting up safe corridors around Dusty's red sweep zone, while the bottom telemetry HUD plots all 5 output logits (<code>North, East, South, West, Wait</code>) and red <code>GATE</code> blocks. After finishing Night 1 in 36 turns, Vesper adapts ("Home in 36 turns? I'll cut across your rug") and deploys a counter-patrol on Night 2.</figcaption>
</figure>

### Zero-shot dual-vacuum Dawn Patrol — exact same 1,158 weights, 16 turns to spare

<figure class="wsp-fig">
  <img src="/blog/reading-a-printed-neural-network/dawn_patrol_live_play.gif" alt="Live browser recording of the exact same 1,158-weight printed neural network beating unseen dual-vacuum Dawn Patrol in 36 turns with 16 turns to spare" loading="lazy" />
  <figcaption>Without changing a single weight, the exact same <code>4.5 KB</code> neural network jumps zero-shot into dual-vacuum <em>Dawn Patrol</em> (Dusty + Pip under a strict 52-turn sunrise deadline) and finishes in 36 turns with <strong>16 turns to spare</strong>.</figcaption>
</figure>

<div class="wsp-trio">
  <figure class="wsp-fig">
    <img src="/blog/reading-a-printed-neural-network/shot_02_midnight_dodge.png" alt="Mid-run Midnight Snack dodge with active GATE flags on the 5-action logits HUD" loading="lazy" />
    <figcaption>Mid-run dodge: <code>North = 76.00</code> selected while blocked tiles trigger red <code>GATE</code>.</figcaption>
  </figure>
  <figure class="wsp-fig">
    <img src="/blog/reading-a-printed-neural-network/shot_03_midnight_win_vesper.png" alt="Midnight Snack Night 1 victory dialog showing Vesper's Before to After counter-patrol map" loading="lazy" />
    <figcaption>Night 1 win modal: Vesper inspects the 36-turn run and adapts Night 2.</figcaption>
  </figure>
  <figure class="wsp-fig">
    <img src="/blog/reading-a-printed-neural-network/shot_05_dawn_patrol_dual_vacuum.png" alt="Zero-shot Dawn Patrol mid-run navigating between Dusty and Pip with 16 spare turns" loading="lazy" />
    <figcaption>Zero-shot Dawn Patrol: Dusty + Pip sweeping simultaneously, <code>16 spare</code> turns left.</figcaption>
  </figure>
</div>

## 2. Benchmark vs. a 120× larger gradient-trained CNN

To keep the baseline honest, we trained a standard **`139,285`-parameter 2D CNN** (`740` Adam steps, `19.4 s`) on exact optimal trajectories from **Midnight Snack Layout A**, then tested both neural networks on held-out **Layout B** (reversed patrols + moved fish) and unseen dual-vacuum **Dawn Patrol**:

| Model | Params | Grad steps | Time | Mid A (8) | Mid B (8) | Dawn zero-shot (12) | Vesper 20-night marathons | Exact optimal |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| **ORC Printed Model (Neon + WSP)** | **1,158** | **0** | **3.71 ms** | **8/8 (100%)** | **8/8 (100%)** | **12/12 (100%)** | **20/20 + 20/20** | **28/28 (0 extra turns)** |
| Gradient-Trained 2D CNN (Adam on Layout A) | 139,285 | 740 | 19,402 ms | 8/8 (100%) | 0/8 (0%) | 2/12 (17%) | — | 9/28 |
| Random-Safe Baseline | 0 | 0 | 0 ms | 0/8 | 0/8 | 0/12 | — | 0/28 |

<figure class="wsp-fig">
  <img src="/blog/reading-a-printed-neural-network/fig1_generalization_benchmark.png" alt="Benchmark comparing ORC Printed Model win rates and parameter footprint against a 120x larger Adam-trained CNN" loading="lazy" />
  <figcaption><strong>Figure 1:</strong> Zero-gradient generalization and log-scale parameter/synthesis cost comparing our standalone printed model against a 120× larger Adam-trained CNN across Layout A, held-out Layout B, unseen dual-vacuum Dawn Patrol, and 20-night adaptive Vesper marathons.</figcaption>
</figure>

The gradient-trained CNN genuinely learned Layout A (`8/8`), then collapsed completely the moment patrols reversed and fish relocated (`0/8` on Layout B, `2/12` on Dawn Patrol). The `1,158`-weight printed model held **`100%` exact optimal** across every night and both 20-night adaptive Vesper marathons (`40/40`).

## 3. A practical field guide: how to read neural network weights

Even without knowing *how* a checkpoint was synthesized, you can inspect raw model files with the same discipline you'd bring to a compiled binary. Here is the five-step weight-forensics workflow we use in ORC Research Lab.

### Step 1 — Inspect `.safetensors` headers safely (no `pickle` execution)

Legacy PyTorch `.pt` / `.pth` files rely on Python `pickle`, which can execute arbitrary code on load before you ever inspect a single float. By contrast, `.safetensors` is a plain, non-executable binary format:

1. **First 8 bytes:** little-endian `uint64` header length `N`.
2. **Next `N` bytes:** UTF-8 JSON mapping each tensor name to `dtype`, `shape`, and `[start, end]` byte offsets.
3. **Remaining bytes:** contiguous raw IEEE-754 tensor bytes.

You can audit any `.safetensors` file with only the Python standard library — zero ML frameworks imported:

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

For our `1,158`-parameter standalone model, the raw float32 payload is literally **`4,632` bytes** (`1,158 × 4` bytes).

### Step 2 — Read sparsity and magnitude tiers

When you unpack the raw `float32` values (`struct.unpack("<" + "f" * n, raw_bytes)`) and plot their log-magnitude distribution, a gradient-trained checkpoint and a structured printed checkpoint look unmistakably different on sight:

- **Dense SGD cloud (`139,285`-param Adam CNN):** `139,284` of `139,285` weights are non-zero (`0.0%` sparse). Values smear into a continuous bell curve around `10⁻²–10⁻¹` because gradient descent superposes weak correlations across every neuron.
- **Structured printed model (`1,158` params):** **`78.5%` exact zeros** (`909` zeros, only **`249` active weights**). Non-zero magnitudes cluster cleanly into three functional tiers: **`~10⁰`** (routing and step accounting), **`~10²`** (barriers and goal signals), and **`~10³`** (hard readout safety clamps).

<figure class="wsp-fig">
  <img src="/blog/reading-a-printed-neural-network/fig2_reading_weights_guide.png" alt="Weight magnitude profiles comparing dense SGD weights against 78.5% sparse functional tiers, alongside safetensors binary layout and IEEE-754 float32 1-ULP bit breakdown" loading="lazy" />
  <figcaption><strong>Figure 2:</strong> Share of active weights across log-magnitude bins comparing the Adam CNN's dense cloud against the printed model's discrete functional tiers (left), alongside the non-executable <code>.safetensors</code> layout and IEEE-754 <code>float32</code> 1-ULP bit breakdown (right).</figcaption>
</figure>

### Step 3 — Audit runtime activation trajectories (not just win rate)

A high win rate alone doesn't prove *how* a model wins. Plotting live forward-pass telemetry turn by turn exposes the internal dynamics immediately.

On two of the tightest nights — *Midnight Snack* `eastBoxB` (`41` turns, `1` strategic Wait dodge, `43` blocked moves) and dual-vacuum *Dawn Patrol* `rightB` (`42/52` turns, `2` strategic Waits, `49` blocked moves) — you can read three distinct signals directly from the forward pass:

1. **Monotonic value progression:** the top-level activation climbs linearly by `+1.0` per turn toward the goal (`59 → 100` on `eastBoxB`, `58 → 100` on `rightB`).
2. **Active safety gating:** the red bars count how many candidate actions are suppressed by the safety gate on each turn (spiking to `3/5` blocked moves as Dusty or Pip sweeps adjacent tiles).
3. **Logit margin separation:** the blue curve tracks the gap between the top safe move and the runner-up safe move, confirming the model picks `Wait` (red diamonds) specifically when moving forward drops below waiting.

<figure class="wsp-fig">
  <img src="/blog/reading-a-printed-neural-network/fig3_neural_trajectory_wsp.png" alt="Turn-by-turn live neural activation trajectory, safety gate counts, and logit margins on eastBoxB and rightB" loading="lazy" />
  <figcaption><strong>Figure 3:</strong> Live activation trajectories paired with per-turn <code>Safety GATE</code> counts and top-1 vs. runner-up safe logit margins across <code>eastBoxB</code> and dual-vacuum <code>rightB</code>.</figcaption>
</figure>

### Step 4 — Prove causality through zero-retrain weight surgery

Reading magnitudes tells you *where* active weights live; **causal intervention** proves *what* they compute. Editing targeted weight groups in the saved `.safetensors` file (with zero retraining) and re-running all 28 nights yields clean, localized causal effects:

| Weight-space intervention (0 retraining) | Params edited | Midnight Snack (16) | Dawn Patrol (12) | Observed effect |
|---|---:|---:|---:|---|
| Baseline Printed Model | 0 | **16/16** | **12/12** | `28/28` exact shortest-path optimal |
| **Style Steering** (5 readout tie-break biases) | 5 | **16/16** | **12/12** | Re-routes `4` turns on Night 1 while keeping `28/28` optimal |
| **Ablate Safety Gate** (zero 13 hazard weights) | 13 | 5/16 | 2/12 | Cat ignores vacuums; only wins when geometric shortest path gets lucky |
| **Ablate Goal-State Group** (zero 16 goal weights) | 16 | 0/16 | 0/12 | Blinds the network to the 3rd fish state; never completes a run |

### Step 5 — IEEE-754 `float32` 1-ULP precision & single-bit Merkle verification

While testing our tamper detector, we caught a classic systems-security gotcha worth sharing for anyone auditing ML integrity gates.

Our first micro-backdoor test tried adding `+1e-5` to the first weight of the first sorted tensor in `.safetensors` — expecting our RFC-6962 Merkle verifier to reject the tampered checkpoint. **Instead, the verifier accepted it.**

Why? That weight sat near `-1000.0`, and in IEEE-754 **32-bit floating point** (`1` sign bit, `8` exponent bits, `23` mantissa bits), the spacing between two adjacent representable floats (*1 ULP*, Unit in the Last Place) around `1000.0` is:

`2^(floor(log2(1000)) - 23) = 2^(9 - 23) = 2^-14 ≈ 6.1035 × 10^-5`

Because `1e-5 < 0.5 × ULP`, IEEE-754 rounded `-1000.0001 + 1e-5` straight back to the **exact same 32-bit pattern** — zero bytes changed on disk, so the cryptographic hash was legitimately identical.

Switching the tamper probe to a true **single-bit `1-ULP` flip** (`torch.nextafter(w, w + 1.0)`) changed the tensor's SHA-256 leaf digest immediately, breaking our **RFC-6962 tensor Merkle root + two-key Ed25519 receipt** (`282e333df8a7ec0d...`) and catching **`4/4` tamper probes** (1-bit weight flip, metadata spoofing, worker self-signing with the release key, and loader model-pin mismatch).

## Interactive weight-forensics sandbox: IEEE-754 `float32` bits & SHA-256

Click any bit below — or test `+1e-5` vs. `Flip 1-ULP LSB bit` — to see how a small decimal perturbation can silently round to zero changed bits while a true 1-bit mantissa flip immediately invalidates the SHA-256 leaf hash of the raw little-endian `.safetensors` float32 bytes.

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
  <img src="/blog/reading-a-printed-neural-network/fig4_weight_surgery_and_merkle.png" alt="Causal weight-space surgery results and Gaussian weight perturbation cliff vs 1-ULP RFC-6962 Merkle gate" loading="lazy" />
  <figcaption><strong>Figure 4:</strong> Targeted zero-retrain weight ablations (left) and additive Gaussian weight noise across all 1,158 parameters (right) showing a sharp recurrent compounding cliff between <code>σ = 10⁻⁴</code> (100%) and <code>σ = 10⁻³</code> (0%) — well to the right of our <code>1-ULP</code> RFC-6962 Merkle + Ed25519 verification gate.</figcaption>
</figure>

## 4. What's next & honest scope

Beyond this `1,158`-parameter standalone model, the same Neon + ORC Weight-Space Programming stack inside our lab already synthesizes **standalone pure Multi-Head Self-Attention Transformers** (`3,821` parameters, `0` convolutions) that play directly from raw visual observations and generalize **`40/40` (`100%`)** across reversed patrols, dual vacuums, randomized unseen rooms, and brand-new resized grids (`7×11` and `11×15`) — verified to a single bit with the same two-key Ed25519 + RFC-6962 Merkle gate.

**Honest boundary:** None of this claims gradient descent is dead for open-ended language, unstructured vision, or unknown stochastic environments. What it demonstrates cleanly is that when structured environment geometry is available, you can synthesize ultra-compact (`4.5 KB`), auditable, causally editable, single-bit-verifiable standalone neural networks with zero training steps that dramatically out-generalize `120×` larger gradient-trained CNNs.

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
