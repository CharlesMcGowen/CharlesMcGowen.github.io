---
title: "I Built a Tiny Neural Network Without Training It, Then Looked Inside"
description: "A 1,158-number neural network, built without training, that wins all 28 nights of a small cat-and-vacuum game. Plus how to open a model file safely, see what its numbers do, and spot if someone changed one."
pubDate: 2026-12-18
tags: ["AI & Systems", "Security", "Python"]
---

A neural network is a big pile of numbers, called weights. Usually those numbers are found by training: the computer guesses, checks and nudges them thousands of times. The result works, but it is hard to say what any one number does.

I tried another route. Using **Neon**, I built a very small network whose numbers were calculated directly from the rules of a game, with no training at all. I call this "printing" a network. It has `1,158` numbers, takes up `4.5 KB` and was built in `3.71 ms` (thousandths of a second).

This post covers two things:

1. **How well it plays** a small game where a cat has to get home while avoiding robot vacuums, compared with a trained network `120×` its size.
2. **How to look inside a model:** open the file safely, see which numbers matter, watch it make decisions, change parts of it to see what they do, and catch tampering.

> *Local research record · December 2026 · Built with Neon.*

## 1. Watch it play

Both recordings below show a web browser running the same `1,158` numbers. The browser's answers matched the original Python version exactly (in all `140` starting outputs compared), at about `11 ms` per turn. There is no large model underneath, no add-on, no searching ahead through possible moves and no table of answers. The network is simply run once each turn.

The game has two modes. In *Midnight Snack*, one vacuum patrols the house, and your rival Vesper changes its route after watching you win. In *Dawn Patrol*, there are two vacuums (Dusty and Pip) and you must get home within 52 turns, before sunrise.

### Midnight Snack: won in 36 turns, the fastest possible

<figure class="wsp-fig">
  <img src="/blog/reading-a-printed-neural-network/midnight_snack_live_play.gif" alt="Live browser recording of the printed standalone neural network beating Midnight Snack Night 1 in 36 turns and continuing into Vesper's Night 2 counter-patrol" loading="lazy" />
  <figcaption>The golden-teal glow shows which paths the network currently sees as safe around Dusty's red sweep zone. The panel at the bottom shows its score for each of the five possible moves (<code>North, East, South, West, Wait</code>), with a red <code>GATE</code> mark on moves it blocks as unsafe. After the win, Vesper changes the vacuum's route for Night 2 ("Home in 36 turns? I'll cut across your rug").</figcaption>
</figure>

### Dawn Patrol: two vacuums, 16 turns to spare

<figure class="wsp-fig">
  <img src="/blog/reading-a-printed-neural-network/dawn_patrol_live_play.gif" alt="Live browser recording of the exact same 1,158-weight printed neural network beating unseen dual-vacuum Dawn Patrol in 36 turns with 16 turns to spare" loading="lazy" />
  <figcaption>Without changing a single number, the same network plays the two-vacuum game and gets home in 36 turns with <strong>16 turns to spare</strong>.</figcaption>
</figure>

<div class="wsp-trio">
  <figure class="wsp-fig">
    <img src="/blog/reading-a-printed-neural-network/shot_02_midnight_dodge.png" alt="Mid-run Midnight Snack dodge with active GATE flags on the 5-action logits HUD" loading="lazy" />
    <figcaption>Dodging mid-game: it picks North (score <code>76.00</code>) while unsafe moves are marked <code>GATE</code>.</figcaption>
  </figure>
  <figure class="wsp-fig">
    <img src="/blog/reading-a-printed-neural-network/shot_03_midnight_win_vesper.png" alt="Midnight Snack Night 1 victory dialog showing Vesper's Before to After counter-patrol map" loading="lazy" />
    <figcaption>After the Night 1 win, Vesper studies the run and changes the route.</figcaption>
  </figure>
  <figure class="wsp-fig">
    <img src="/blog/reading-a-printed-neural-network/shot_05_dawn_patrol_dual_vacuum.png" alt="Zero-shot Dawn Patrol mid-run navigating between Dusty and Pip with 16 spare turns" loading="lazy" />
    <figcaption>Dawn Patrol: Dusty and Pip sweeping at once, <code>16</code> turns in reserve.</figcaption>
  </figure>
</div>

## 2. Compared with a trained network 120× larger

For comparison, we trained a standard image-style network (a CNN) with `139,285` numbers. It learned from perfect games on one house, **Layout A**, over `740` training steps (`19.4 s`). Then we tested both networks on **Layout B** (patrols reversed, fish moved) and on Dawn Patrol, neither of which the trained network had seen.

One difference to keep in mind: the printed network was built from the game's rules, while the trained network only had examples from Layout A to learn from.

| Model | Numbers | Training steps | Time to make | Layout A wins | Layout B wins | Dawn Patrol wins | Vesper 20-night runs | Fastest possible route |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| **Printed network (Neon)** | **1,158** | **0** | **3.71 ms** | **8/8** | **8/8** | **12/12** | **20/20 + 20/20** | **28/28** |
| Trained network (CNN) | 139,285 | 740 | 19,402 ms | 8/8 | 0/8 | 2/12 | not run | 9/28 |
| Random safe moves | 0 | 0 | 0 ms | 0/8 | 0/8 | 0/12 | not run | 0/28 |

<figure class="wsp-fig">
  <img src="/blog/reading-a-printed-neural-network/fig1_generalization_benchmark.png" alt="Benchmark comparing ORC Printed Model win rates and parameter footprint against a 120x larger Adam-trained CNN" loading="lazy" />
  <figcaption><strong>Figure 1:</strong> Wins on each set of nights (left), and the size and build time of each network (right, on a scale where each step is ten times bigger).</figcaption>
</figure>

The trained network really did learn Layout A (`8/8`). But once the patrols reversed and the fish moved, it fell apart (`0/8` on Layout B, `2/12` on Dawn Patrol). The printed network took the fastest possible route on all `28` nights and won all `40` nights of the two 20-night runs against Vesper.

## 3. How to look inside a model

You can inspect a saved model as carefully as you would inspect a program someone sent you. Here are five steps. They work on model files in the `.safetensors` format.

### Step 1: Open the file without running anything in it

Older PyTorch files (`.pt` / `.pth`) use Python's `pickle` format, which can run hidden code the moment you load them. A `.safetensors` file only holds data:

1. **First 8 bytes:** how long the header is.
2. **Header:** readable text (JSON) listing each block of numbers, its type, its shape and where it sits in the file.
3. **Everything else:** the numbers themselves.

So you can list what is inside using only standard Python, with no AI libraries:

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

Each number here takes 4 bytes, so the printed network's numbers come to exactly `4,632` bytes.

### Step 2: Look at which numbers are zero, and how big the rest are

A trained network and a printed one look very different:

- **Trained network:** `139,284` of its `139,285` numbers are not zero. Their sizes blur into one smooth hump, mostly between `0.01` and `0.1`. The knowledge is spread thinly across everything.
- **Printed network:** `909` of its numbers (**`78.5%`**) are exactly zero, leaving only **`249`** that do anything. Those fall into three size groups: around **`1`** (moving information around and counting turns), around **`100`** (walls and goals) and around **`1,000`** (hard safety limits on the final choice).

<figure class="wsp-fig">
  <img src="/blog/reading-a-printed-neural-network/fig2_reading_weights_guide.png" alt="Weight magnitude profiles comparing dense SGD weights against 78.5% sparse functional tiers, alongside safetensors binary layout and IEEE-754 float32 1-ULP bit breakdown" loading="lazy" />
  <figcaption><strong>Figure 2:</strong> Sizes of the non-zero numbers in each network (left), and how the file and a single number are laid out (right).</figcaption>
</figure>

### Step 3: Watch it decide, not just whether it wins

Winning does not show *how* a model wins. Recording what happens inside it turn by turn does. On two of the hardest nights (one of each mode), three things are visible:

1. **Steady progress:** the network's own score for "how close am I" rises by exactly `1` each turn until it reaches `100`.
2. **Safety blocking:** the red bars count how many of the five moves are blocked as unsafe each turn (up to `3` when a vacuum is next to the cat).
3. **Knowing when to wait:** the blue line shows how far the best safe move is ahead of the second best. It picks `Wait` (red diamonds) only when moving on would score lower than staying put.

<figure class="wsp-fig">
  <img src="/blog/reading-a-printed-neural-network/fig3_neural_trajectory_wsp.png" alt="Turn-by-turn live neural activation trajectory, safety gate counts, and logit margins on eastBoxB and rightB" loading="lazy" />
  <figcaption><strong>Figure 3:</strong> Progress score, blocked moves and the best move's lead, turn by turn, on two hard nights.</figcaption>
</figure>

### Step 4: Change some numbers and see what breaks

To test what a group of numbers does, edit it in the saved file and play all 28 nights again, with no retraining:

| Change | Numbers edited | Midnight Snack (16) | Dawn Patrol (12) | What happened |
|---|---:|---:|---:|---|
| No change | 0 | **16/16** | **12/12** | Fastest route on all 28 nights |
| **Change tie-breaks** (which move it prefers when two are equally good) | 5 | **16/16** | **12/12** | Takes a different route in places on Night 1, still a fastest one |
| **Remove the safety check** (set to zero) | 13 | 5/16 | 2/12 | The cat ignores the vacuums and wins only by luck |
| **Remove part of the goal tracking** (set to zero) | 16 | 0/16 | 0/12 | Can no longer handle the third fish stage and never finishes |

Because each change breaks, or alters, one specific behavior, this is good evidence that those numbers are responsible for it.

### Step 5: Check that nobody changed the file

To detect tampering, we take a digital fingerprint (a hash) of the numbers and sign it. Change anything and the fingerprint no longer matches. While testing this, we hit a trap worth knowing about.

Our first test added a tiny amount, `0.00001`, to a number near `-1000`, expecting the check to reject the file. **It accepted it.**

The reason is that computers store these numbers with limited precision (32 bits each). Near `1000`, the closest two values the computer can store are about `0.000061` apart. Our change was less than half of that gap, so it was rounded away. The file had not changed at all, and the check was right to accept it.

We then changed the number by the smallest step the computer can actually store. This time the fingerprint changed and the check rejected the file. It also caught three other kinds of tampering: edited file information, a signature from the wrong key, and loading a different model from the one approved.

The lesson: when you test a tamper check, first confirm that your "tampered" file is really different.

## Try it: flip a bit

Below is one stored number shown as its 32 bits. Try adding `0.00001` and nothing changes. Flip the last bit and the fingerprint changes completely. You can also click any bit.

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
  <img src="/blog/reading-a-printed-neural-network/fig4_weight_surgery_and_merkle.png" alt="Causal weight-space surgery results and Gaussian weight perturbation cliff vs 1-ULP RFC-6962 Merkle gate" loading="lazy" />
  <figcaption><strong>Figure 4:</strong> Results of the edits in Step 4 (left). On the right, random noise is added to all 1,158 numbers: at a size of <code>0.0001</code> the network still wins everything, but at <code>0.001</code> it wins nothing, because small errors pile up over its many repeated steps. The fingerprint check notices changes even smaller than these.</figcaption>
</figure>

## 4. What this does and doesn't show

This does not mean training is obsolete. The approach worked here because the game is small and its rules are fully known. Language, photos and unpredictable situations are a different matter.

What it does show is that for a problem like this, you can build a very small network (`4.5 KB`) that handles new layouts, can be inspected and edited piece by piece, and can be checked for changes down to a single bit. And looking inside a model file takes little more than standard Python.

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
