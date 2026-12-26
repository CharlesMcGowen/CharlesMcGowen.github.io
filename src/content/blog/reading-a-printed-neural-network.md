---
title: "Writing Neural Network Weights Directly: An Educational Walkthrough"
description: "An educational look at a 1,158-weight neural network written directly from game rules instead of training, plus how to read a .safetensors file safely, test weight edits, and catch a float32 rounding trap in tamper checks."
summary: "A five-layer neural network with 1,158 weights (909 exact zeros and 249 non-zero weights) calculated straight from game rules in 3.71 ms won all 28 benchmark nights, including unseen floor layouts and two-vacuum boards where a 139,285-weight trained CNN dropped to 0 of 8 and 2 of 12. The walkthrough opens the saved .safetensors file in standard Python, edits small groups of weights to switch specific behaviors on and off, and shows why tiny decimal edits that round away inside 32-bit floats need single-bit digital fingerprint checks (packaged in safetensors-audit)."
pubDate: 2026-12-18
tags: ["AI & Systems", "Security", "Python"]
---

A neural network stores its behavior as a list of floating-point numbers called weights. Usually you find those weights by training: running thousands of guesses and nudging the numbers toward lower error. The finished model works, but reading a single weight rarely tells you what it controls.

What does a neural network look like when its weights are written straight from rules instead of found by training? Here is a small example you can inspect from top to bottom: 1,158 weights, 4.5 KB on disk, built in 3.71 ms with zero gradient steps.

To see how it behaves, the post compares it against a trained baseline 120× larger, parses the saved `.safetensors` file with standard Python, edits specific weights to confirm their jobs, and tests whether a signed hash catches a single altered bit.

## Watch the 1,158 weights play

Both recordings below run in a browser using the exact same 1,158 weights. Across all 140 starting outputs compared, the browser matched Python exactly at about 11 ms per turn. The network runs once per turn to score the five moves, with no larger model, tree search, or lookup table behind it.

The game has two modes. In *Midnight Snack*, one vacuum patrols the house while a rival named Vesper watches your win and changes the route for the next night. In *Dawn Patrol*, two vacuums (Dusty and Pip) sweep at once and you have 52 turns to get home before sunrise.

### Midnight Snack: home in 36 turns

<figure class="wsp-fig">
  <img src="/blog/reading-a-printed-neural-network/midnight_snack_live_play.gif" alt="Live browser recording of the printed standalone neural network beating Midnight Snack Night 1 in 36 turns and continuing into Vesper's Night 2 counter-patrol" loading="lazy" />
  <figcaption>The teal-and-gold glow marks tiles the network reads as safe around Dusty's red sweep zone. Along the bottom are scores for <code>North, East, South, West, Wait</code>, with a red <code>GATE</code> tag on blocked moves. After the win, Vesper changes the patrol for Night 2 ("Home in 36 turns? I'll cut across your rug").</figcaption>
</figure>

### Dawn Patrol: two vacuums, never trained on this mode

<figure class="wsp-fig">
  <img src="/blog/reading-a-printed-neural-network/dawn_patrol_live_play.gif" alt="Live browser recording of the exact same 1,158-weight printed neural network beating unseen dual-vacuum Dawn Patrol in 36 turns with 16 turns to spare" loading="lazy" />
  <figcaption>Same file, zero edits. It clears the two-vacuum board in 36 turns with 16 turns left on the clock.</figcaption>
</figure>

<div class="wsp-trio">
  <figure class="wsp-fig">
    <img src="/blog/reading-a-printed-neural-network/shot_02_midnight_dodge.png" alt="Mid-run Midnight Snack dodge with active GATE flags on the 5-action logits HUD" loading="lazy" />
    <figcaption>Mid-run dodge: it picks <code>North</code> (score 76.00) while unsafe moves wear a <code>GATE</code> tag.</figcaption>
  </figure>
  <figure class="wsp-fig">
    <img src="/blog/reading-a-printed-neural-network/shot_03_midnight_win_vesper.png" alt="Midnight Snack Night 1 victory dialog showing Vesper's Before to After counter-patrol map" loading="lazy" />
    <figcaption>Night 1 ends and Vesper updates the patrol route.</figcaption>
  </figure>
  <figure class="wsp-fig">
    <img src="/blog/reading-a-printed-neural-network/shot_05_dawn_patrol_dual_vacuum.png" alt="Zero-shot Dawn Patrol mid-run navigating between Dusty and Pip with 16 spare turns" loading="lazy" />
    <figcaption>Dusty and Pip sweeping at once, 16 turns left.</figcaption>
  </figure>
</div>

## The trained CNN dropped to 0/8 on Layout B

For comparison, the same pipeline trained a CNN with 139,285 weights on optimal games from one house, Layout A. Training took 740 steps and 19,402 ms (about 19.4 s). Then both models ran on Layout B (patrols reversed, fish moved) and on Dawn Patrol.

The printed network was derived from the game rules. The CNN only saw example games from Layout A.

| Model | Weights | Training steps | Time to make | Layout A wins | Layout B wins | Dawn Patrol wins | Vesper 20-night runs | Fastest possible route |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Written network (direct rules) | 1,158 | 0 | 3.71 ms | 8/8 | 8/8 | 12/12 | 20/20 + 20/20 | 28/28 |
| Trained network (CNN) | 139,285 | 740 | 19,402 ms | 8/8 | 0/8 | 2/12 | not run | 9/28 |
| Random safe moves | 0 | 0 | 0 ms | 0/8 | 0/8 | 0/12 | not run | 0/28 |

<figure class="wsp-fig">
  <img src="/blog/reading-a-printed-neural-network/fig1_generalization_benchmark.png" alt="Bar charts comparing wins, size and build effort of the printed network and a trained network 120 times its size" loading="lazy" />
  <figcaption>Figure 1: Win rates by scenario on the left. Size and build time on the right, using a log scale.</figcaption>
</figure>

The CNN won 8/8 on Layout A, then dropped to 0/8 on Layout B and 2/12 on Dawn Patrol. The printed network took the shortest route on all 28 nights and won both 20-night runs against Vesper.

## Opening a model file without running code

Older PyTorch checkpoints (`.pt` and `.pth`) store weights with Python's `pickle`, which can execute code when loaded. A `.safetensors` file holds only raw data: an 8-byte little-endian unsigned integer giving the header length, a UTF-8 JSON header listing each tensor's name, dtype, shape, and byte offsets, and the weight bytes after that.

Standard Python reads the full header without ML libraries:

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

Each weight is a 4-byte float, so 1,158 weights take 4,632 raw bytes.

## Where the 249 non-zero weights are

In the trained CNN, 139,284 of 139,285 weights are non-zero. Most sit in a single band between 0.01 and 0.1.

In the printed network, **909 of 1,158 weights (78.5%) are zero**. The remaining 249 fall into three ranges: near 1 (passing state and counting turns), near 100 (walls and goals), and near 1,000 (safety gates on the final scores).

<figure class="wsp-fig">
  <img src="/blog/reading-a-printed-neural-network/fig2_reading_weights_guide.png" alt="Sizes of the non-zero numbers in the trained and printed networks, beside a diagram of the model file and one stored number as 32 bits" loading="lazy" />
  <figcaption>Figure 2: Magnitudes of non-zero weights for both networks on the left. On the right, the file layout and a single 32-bit float.</figcaption>
</figure>

## Logging internal scores on two hard nights

Win counts do not show why a model picked a move on a given turn. The test harness logged the network's internal values turn by turn on one hard *Midnight Snack* night and one hard *Dawn Patrol* night.

The progress score climbed by 1 each turn until it reached 100. Red bars count how many of the five moves were blocked as unsafe, peaking at 3 when a vacuum was next to the cat. The blue line is the score gap between the best safe move and the second best. It picked `Wait` (red diamonds) only when moving scored lower than staying put.

<figure class="wsp-fig">
  <img src="/blog/reading-a-printed-neural-network/fig3_neural_trajectory_wsp.png" alt="Progress score, blocked moves and the best move's lead, turn by turn, on two hard nights" loading="lazy" />
  <figcaption>Figure 3: Internal progress score, gated moves, and top-move margin turn by turn on two hard nights.</figcaption>
</figure>

## Editing the weights directly to see what breaks

To verify which weights control each behavior, the script edited them directly in the saved file and replayed all 28 nights without retraining.

| Change | Weights edited | Midnight Snack (16) | Dawn Patrol (12) | Result |
|---|---:|---:|---:|---|
| No change | 0 | 16/16 | 12/12 | Fastest route on all 28 nights |
| Flip tie-breaks | 5 | 16/16 | 12/12 | Takes a different route in places on Night 1, still optimal |
| Zero out safety gate | 13 | 5/16 | 2/12 | Ignores vacuums and wins only by luck |
| Zero out goal tracking | 16 | 0/16 | 0/12 | Stops on the third fish stage and never finishes |

Changing 5 tie-break weights rerouted Night 1 without adding a turn. Setting 13 safety weights to zero made the cat ignore vacuums, dropping wins to 5/16 and 2/12. Setting 16 goal-tracking weights to zero stopped every run at the third fish stage.

## The tamper test that passed when it shouldn't have

Next, the check hashed the raw weight bytes and signed the digest. Before reading on, guess what happens if you add 0.00001 to a weight near -1,000 and run the verifier. **It accepted the file.**

A 32-bit float near 1,000 spaces representable values about 0.000061 apart. Adding 0.00001 moved the value less than half a step, so float32 rounded it back to the original 4 bytes before writing.

Bumping the weight by one actual float32 step (1 ULP) changed the hash and failed verification. The check also rejected edited header metadata, a signature from the wrong key, and a different model file.

## Flip a bit yourself

Here is -1000.0001 as 32 bits. Click "Add 0.00001" and the SHA-256 hash stays identical. Click "Flip the last bit" (or click any bit) and the hash changes.

<div id="f32-lab">
  <div class="fl-controls">
    <input id="f32-input" type="text" value="-1000.0001" spellcheck="false" autocomplete="off" aria-label="Number to store" />
    <button type="button" id="btn-add-1e5">Add 0.00001</button>
    <button type="button" id="btn-flip-ulp" class="fl-primary">Flip the last bit</button>
    <button type="button" id="btn-reset">Reset</button>
  </div>
  <div id="f32-bits" class="fl-bits" aria-label="The 32 bits of the stored number"></div>
  <div id="f32-out" class="fl-out" aria-live="polite">Loading…</div>
</div>

<figure class="wsp-fig">
  <img src="/blog/reading-a-printed-neural-network/fig4_weight_surgery_and_merkle.png" alt="Nights won after changing groups of numbers, and after adding random noise, with the level at which the fingerprint check notices a change" loading="lazy" />
  <figcaption>Figure 4: Win counts after the weight edits above (left). On the right, random noise across all 1,158 weights: at 0.0001 it still wins everything, while at 0.001 it wins zero nights as tiny errors pile up across repeated steps. The hash check catches edits smaller than both.</figcaption>
</figure>

## Where this stops working

Calculating weights directly worked here because the game is small and every rule is known up front. It does not apply to language, photos, or open-ended environments where you cannot write the transition rules down. On this grid task, though, the 4.5 KB file runs without training, handles unseen layouts, can be edited piece by piece, and verifies down to a single bit in standard Python.

## Companion CLI tool: `safetensors-audit`

The `.safetensors` inspector, layer-by-layer diff, 1-ULP bit-flip check, and RFC 6962 Merkle plus Ed25519 receipt verifier are packaged as a standalone Python library and CLI with zero PyTorch dependency: [github.com/CharlesMcGowen/safetensors-audit](https://github.com/CharlesMcGowen/safetensors-audit).

## References

- Tamar et al. (2016), [Value Iteration Networks (arXiv:1602.02867)](https://arxiv.org/abs/1602.02867)
- Hugging Face, [safetensors format documentation](https://huggingface.co/docs/safetensors/index)
- IETF, [RFC 6962: Certificate Transparency](https://datatracker.ietf.org/doc/html/rfc6962) (Merkle tree hashing)
- IETF, [RFC 8032: Edwards-Curve Digital Signature Algorithm (EdDSA)](https://datatracker.ietf.org/doc/html/rfc8032) (Ed25519 signatures)
- Python Software Foundation, [math.ulp documentation](https://docs.python.org/3/library/math.html#math.ulp) (IEEE 754 unit in the last place)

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
    let lastAction = "Loaded the starting number";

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
        el.title = (i === 0 ? "Sign" : i < 9 ? `Exponent bit ${8 - i}` : `Mantissa bit ${31 - i}`) + " bit (click to flip)";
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
        ? '<span class="fl-ok">Same 32 bits, so the fingerprint is unchanged</span>'
        : `<span class="fl-warn">${diff} bit(s) changed, so the fingerprint no longer matches</span>`;

      out.innerHTML =
        `<div><strong>Action:</strong> ${lastAction}</div>` +
        `<div><strong>Stored number:</strong> ${curVal.toPrecision(9)} &middot; <strong>Smallest step here:</strong> ${ulp.toExponential(4)}</div>` +
        `<div><strong>Original fingerprint:</strong> ${hBase.slice(0, 32)}…</div>` +
        `<div><strong>Current fingerprint:</strong> ${hCur.slice(0, 32)}…</div>` +
        `<div>${verdict}</div>`;
    }

    inp.onchange = () => {
      const v = Number(inp.value);
      if (!Number.isFinite(v)) return;
      baseU32 = f32ToU32(v);
      curU32 = baseU32;
      lastAction = "Set a new starting number";
      render();
    };
    document.getElementById("btn-add-1e5").onclick = () => {
      curU32 = f32ToU32(u32ToF32(baseU32) + 1e-5);
      inp.value = String(u32ToF32(curU32));
      lastAction = "Added 0.00001";
      render();
    };
    document.getElementById("btn-flip-ulp").onclick = () => {
      curU32 = (baseU32 ^ 1) >>> 0;
      inp.value = String(u32ToF32(curU32));
      lastAction = "Flipped the last bit";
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
