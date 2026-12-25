---
title: "What Keeps Two Rings Apart? Exact Census, Lean 4 Obstructions, and Two-Host Parity Transfer"
description: "Exploring reversible chip-splitting on finite rings: Lean 4 obstruction proofs, an exact census across 797,148 states (n = 3..12), prefix-height collisions, and a two-host neural vs. text transfer test."
pubDate: 2026-12-15
tags: ["AI & Systems", "Python"]
---

<figure class="wsp-fig">
  <img src="/blog/what-keeps-two-rings-apart/hero_two_rings.jpg" alt="Editorial illustration of two ornate brushed-brass circular rings dotted with gold, mint, and lavender beads, separated by a translucent crystalline barrier with coral-lit edges." />
</figure>

Picture a ring of *n* sites numbered 0 through *n* - 1. Each site holds 0, 1, or 2 chips, giving 3^*n* total configurations. One reversible move applies.

A split takes a site holding 2 chips and hands 1 chip to each neighbor, as long as neither neighbor already sits at 2. A merge runs it backwards: pull 1 chip from each neighbor onto an empty site between them. In short, any triple (a, 2, b) with a ≤ 1 and b ≤ 1 steps to (a + 1, 0, b + 1) and back.

I wanted to know what keeps two rings apart. Is there one clean rule that decides reachability for any *n*?

Below is what I proved in Lean 4, what turned up in an exact census through *n* = 12 (797,148 states), and what happened when I tested whether a 16-byte learned packet could carry a hidden parity rule between two hosts better than plain text.

## Test any pair of rings

Type two equal-length strings of 0, 1, and 2 (length 3 to 16), or pick a preset. Position 0 sits at the top and runs clockwise.

<div id="ring-lab">
  <div class="rl-grid">
    <label class="rl-col">
      <span>Start ring</span>
      <input id="rl-x" type="text" value="100100" maxlength="16" spellcheck="false" autocomplete="off" aria-label="Start ring" />
      <svg id="rl-svg-x" class="rl-svg" viewBox="0 0 200 200" aria-hidden="true"></svg>
    </label>
    <label class="rl-col">
      <span>Target ring</span>
      <input id="rl-y" type="text" value="011000" maxlength="16" spellcheck="false" autocomplete="off" aria-label="Target ring" />
      <svg id="rl-svg-y" class="rl-svg" viewBox="0 0 200 200" aria-hidden="true"></svg>
    </label>
  </div>
  <div class="rl-actions">
    <button type="button" id="rl-check" class="rl-primary">Check path</button>
    <button type="button" id="rl-preset-lean">Lean obstruction (n=6)</button>
    <button type="button" id="rl-preset-good">Reachable pair (3 steps)</button>
    <button type="button" id="rl-preset-height">Height collision (n=7)</button>
  </div>
  <div id="rl-out" class="rl-verdict" aria-live="polite"></div>
</div>

<style>
  #ring-lab {
    background: var(--bg-card);
    border: 1px solid var(--border);
    border-radius: var(--radius);
    padding: 1.1rem 1.2rem;
    margin: 1.2rem 0 1.8rem;
  }
  #ring-lab .rl-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 1rem;
  }
  #ring-lab .rl-col {
    display: flex;
    flex-direction: column;
    gap: .4rem;
    font-size: .9rem;
    font-weight: 600;
    color: var(--muted);
  }
  #ring-lab input {
    width: 100%;
    background: var(--bg-elev);
    color: var(--text);
    border: 1px solid var(--border);
    border-radius: 7px;
    padding: .45rem .65rem;
    font: 600 1rem/1.3 ui-monospace, SFMono-Regular, Consolas, monospace;
    letter-spacing: 2px;
  }
  #ring-lab input:focus { outline: 2px solid var(--accent); outline-offset: 1px; }
  #ring-lab .rl-svg { display: block; width: 100%; max-height: 190px; margin: .25rem auto 0; }
  #ring-lab .rl-actions { display: flex; flex-wrap: wrap; gap: .5rem; margin-top: .8rem; }
  #ring-lab button {
    font: 600 .86rem/1.2 system-ui, sans-serif;
    padding: .45rem .8rem;
    border-radius: 7px;
    border: 1px solid var(--border);
    background: var(--bg-elev);
    color: var(--text);
    cursor: pointer;
  }
  #ring-lab button:hover { border-color: var(--brass); background: var(--bg-card-hover); }
  #ring-lab button.rl-primary {
    background: var(--accent);
    color: var(--accent-fg);
    border-color: var(--accent);
  }
  #ring-lab button.rl-primary:hover { filter: brightness(1.06); }
  #ring-lab .rl-verdict {
    margin-top: .9rem;
    padding: .75rem .95rem;
    background: var(--bg-elev);
    border-left: 3px solid var(--brass);
    border-radius: 0 7px 7px 0;
    font-size: .92rem;
    color: var(--muted);
  }
  #ring-lab .rl-verdict strong { color: var(--text); }
  #ring-lab .rl-path {
    margin-top: .45rem;
    font-family: ui-monospace, SFMono-Regular, Consolas, monospace;
    font-size: .84rem;
    color: var(--link);
    word-break: break-word;
  }
  @media (max-width: 560px) {
    #ring-lab .rl-grid { grid-template-columns: 1fr; }
  }
</style>

<script>
  (() => {
    const xEl = document.getElementById('rl-x');
    const yEl = document.getElementById('rl-y');
    const svgX = document.getElementById('rl-svg-x');
    const svgY = document.getElementById('rl-svg-y');
    const outEl = document.getElementById('rl-out');
    if (!xEl || !yEl || !svgX || !svgY || !outEl) return;

    const parse = (s) => {
      const t = s.trim();
      if (t.length < 3 || t.length > 16 || /[^012]/.test(t)) return null;
      return Array.from(t, Number);
    };

    const basic = (a) => {
      let sum = 0, mom = 0;
      for (let i = 0; i < a.length; i++) { sum += a[i]; mom += i * a[i]; }
      return [sum, mom % a.length];
    };

    const profile = (a) => {
      const h = [0];
      for (const c of a) h.push(h[h.length - 1] + c - 1);
      const k = Math.abs(h.pop());
      if (k === 0) {
        const m = Math.min(...h);
        return h.map((v) => v - m).sort((p, q) => p - q).join(',');
      }
      const cnt = new Array(k).fill(0);
      for (const v of h) cnt[((v % k) + k) % k]++;
      let best = null;
      for (let j = 0; j < k; j++) {
        const rot = [];
        for (let i = 0; i < k; i++) rot.push(cnt[(j + i) % k]);
        const key = rot.join(',');
        if (best === null || key < best) best = key;
      }
      return `mod${k}:[${best}]`;
    };

    const drawRing = (svg, raw) => {
      const a = parse(raw);
      if (!a) {
        svg.innerHTML = '<text x="100" y="104" text-anchor="middle" fill="#ffada1" font-size="12">Use 3–16 digits (0, 1, 2)</text>';
        return;
      }
      const n = a.length, cx = 100, cy = 100, r = 68;
      const parts = [`<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#496766" stroke-width="2" />`];
      for (let i = 0; i < n; i++) {
        const ang = -Math.PI / 2 + (2 * Math.PI * i) / n;
        const x = cx + r * Math.cos(ang);
        const y = cy + r * Math.sin(ang);
        const lx = cx + (r + 20) * Math.cos(ang);
        const ly = cy + (r + 20) * Math.sin(ang) + 4;
        const fill = a[i] === 0 ? '#07181a' : a[i] === 1 ? '#143738' : '#49371f';
        const stroke = a[i] === 2 ? '#ffda80' : '#80f2db';
        parts.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="12" fill="${fill}" stroke="${stroke}" stroke-width="2" />`);
        if (a[i] === 1) {
          parts.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4" fill="#80f2db" />`);
        } else if (a[i] === 2) {
          parts.push(`<circle cx="${(x - 4).toFixed(1)}" cy="${y.toFixed(1)}" r="3.4" fill="#ffda80" />`);
          parts.push(`<circle cx="${(x + 4).toFixed(1)}" cy="${y.toFixed(1)}" r="3.4" fill="#ffda80" />`);
        }
        parts.push(`<text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="middle" fill="#cedecf" font-size="10">${i}</text>`);
      }
      svg.innerHTML = parts.join('');
    };

    const moves = (s) => {
      const n = s.length;
      const a = Array.from(s, Number);
      const res = [];
      for (let i = 0; i < n; i++) {
        const l = (i - 1 + n) % n, r = (i + 1) % n;
        for (const d of [1, -1]) {
          if (a[i] - 2 * d >= 0 && a[i] - 2 * d <= 2 && a[l] + d >= 0 && a[l] + d <= 2 && a[r] + d >= 0 && a[r] + d <= 2) {
            const b = a.slice();
            b[l] += d; b[i] -= 2 * d; b[r] += d;
            res.push(b.join(''));
          }
        }
      }
      return res;
    };

    const runCheck = () => {
      const xs = xEl.value.trim(), ys = yEl.value.trim();
      drawRing(svgX, xs);
      drawRing(svgY, ys);
      const x = parse(xs), y = parse(ys);
      if (!x || !y) {
        outEl.innerHTML = '<strong>Invalid input:</strong> enter 3 to 16 digits using only <code>0</code>, <code>1</code>, and <code>2</code>.';
        return;
      }
      if (x.length !== y.length) {
        outEl.innerHTML = '<strong>Length mismatch:</strong> both rings must have the same number of sites.';
        return;
      }
      const bx = basic(x), by = basic(y);
      const px = profile(x), py = profile(y);
      const invLine = `Total/moment: <code>(${bx[0]}, ${bx[1]})</code> vs <code>(${by[0]}, ${by[1]})</code> · Height profile: <code>${px === py ? 'match' : 'differ'}</code>`;

      if (bx[0] !== by[0] || bx[1] !== by[1]) {
        outEl.innerHTML = `<strong>Unreachable</strong> — total chip count or circular moment differs.<br>${invLine}`;
        return;
      }
      if (px !== py) {
        outEl.innerHTML = `<strong>Unreachable</strong> — prefix-height profiles differ (blocked before search).<br>${invLine}`;
        return;
      }

      const LIMIT = 50000;
      const q = [xs];
      const prev = new Map([[xs, null]]);
      for (let head = 0; head < q.length; head++) {
        const cur = q[head];
        if (cur === ys) {
          const path = [];
          for (let z = cur; z !== null; z = prev.get(z)) path.push(z);
          path.reverse();
          outEl.innerHTML = `<strong>Reachable in ${path.length - 1} move${path.length - 1 === 1 ? '' : 's'}</strong> (visited ${prev.size} state${prev.size === 1 ? '' : 's'}).<br>${invLine}<div class="rl-path">${path.join(' → ')}</div>`;
          return;
        }
        if (prev.size >= LIMIT) {
          outEl.innerHTML = `<strong>Unresolved</strong> — reached client search limit (${LIMIT.toLocaleString()} states).<br>${invLine}`;
          return;
        }
        for (const nxt of moves(cur)) {
          if (!prev.has(nxt)) {
            prev.set(nxt, cur);
            q.push(nxt);
          }
        }
      }
      outEl.innerHTML = `<strong>Unreachable</strong> — exhausted the entire connected component of size <strong>${prev.size}</strong>${prev.size === 1 ? ' (start state is frozen)' : ''}.<br>${invLine}`;
    };

    const setPair = (a, b) => { xEl.value = a; yEl.value = b; runCheck(); };
    xEl.addEventListener('input', () => drawRing(svgX, xEl.value));
    yEl.addEventListener('input', () => drawRing(svgY, yEl.value));
    document.getElementById('rl-check')?.addEventListener('click', runCheck);
    document.getElementById('rl-preset-lean')?.addEventListener('click', () => setPair('100100', '011000'));
    document.getElementById('rl-preset-good')?.addEventListener('click', () => setPair('202000', '101101'));
    document.getElementById('rl-preset-height')?.addEventListener('click', () => setPair('0220000', '2002000'));
    runCheck();
  })();
</script>

## Two conserved numbers break down at n = 4

Every legal move keeps two simple numbers unchanged: total chip count (Σ x_i) and weighted circular moment (Σ i · x_i mod *n*).

At *n* = 3, those two numbers separate all 17 connected components. At *n* = 4 they start missing splits. By *n* ≥ 6, one counterexample works for every ring size.

Start at 100100... (single chips at positions 0 and 3). Aim for 011000... (single chips at positions 1 and 2). Both states are legal. Both hold 2 chips total. Both share weighted sum 0 + 3 = 1 + 2 = 3 (mod *n*). Yet 100100... has no 2 to split and no empty site between two chips to merge. It sits frozen.

I formalized the state space, move relation, and obstruction theorem in Lean 4 (v4.33.1, zero `sorry`, standard axioms `propext` and `Quot.sound` only):

```lean
theorem obstruction (n : Nat) (h : 6 ≤ n) :
    legal n (chips 0 3) ∧ legal n (chips 1 2) ∧
    count (chips 0 3) n = count (chips 1 2) n ∧
    weight (chips 0 3) n % n = weight (chips 1 2) n % n ∧
    ¬ Path n (chips 0 3) (chips 1 2)
```

Even rings add a third lock. Every split removes 2 chips from one site and gives 1 to each neighbor of opposite parity, so chip-count parity on even-indexed sites (`evenMass x % 2`) never flips. I proved `RingLab.parityObstruction` for *n* = 14 in Lean 4 under the same standard axioms. If `evenMass x % 2 ≠ evenMass y % 2`, no path exists.

## An exact census through 797,148 states

To see how wide the gap gets, I ran an exhaustive Union-Find census across *n* = 3 through *n* = 12 (797,148 states total) and cross-checked every component-size histogram with breadth-first search (`bfs_agrees = true` for every *n*).

I also tracked a stronger invariant: the prefix-height profile. Compute the running sums of x_i - 1 starting at 0 and drop the last sum. Let *k* = |Σ (x_i - 1)| be the absolute winding number. If *k* = 0, shift the minimum height to 0 and sort. If *k* > 0, reduce heights mod *k* and take the lexicographically smallest cyclic shift of residue counts. A split or merge swaps two adjacent heights (shifted by ±*k* across the seam), so this profile cannot change along a path.

| Ring size *n* | States (3^*n*) | Undirected edges | True components | Frozen states | Largest component | (total, moment) classes | + height profile classes | First height collision |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | :--- |
| 3 | 27 | 12 | 17 | 9 | 3 | 17 | 17 | *none* |
| 4 | 81 | 48 | 38 | 23 | 6 | 30 | 31 | 2200 vs. 0220 |
| 5 | 243 | 180 | 88 | 53 | 10 | 47 | 70 | 02200 vs. 11110 |
| 6 | 729 | 648 | 207 | 117 | 20 | 68 | 91 | 122000 vs. 211100 |
| 7 | 2,187 | 2,268 | 491 | 255 | 42 | 93 | 275 | 0220000 vs. 2002000 |
| 8 | 6,561 | 7,776 | 1,172 | 559 | 80 | 122 | 396 | 02200000 vs. 20020000 |
| 9 | 19,683 | 26,244 | 2,811 | 1,233 | 180 | 155 | 861 | 022000000 vs. 200200000 |
| 10 | 59,049 | 87,480 | 6,760 | 2,723 | 350 | 192 | 1,255 | 0220000000 vs. 2002000000 |
| 11 | 177,147 | 288,684 | 16,286 | 6,009 | 770 | 233 | 4,238 | 02200000000 vs. 20020000000 |
| 12 | 531,441 | 944,784 | 39,269 | 13,253 | 1,512 | 278 | 4,735 | 022000000000 vs. 200200000000 |

Fragmentation explodes fast. At *n* = 12, there are 39,269 connected components and 13,253 frozen single-state islands. Total plus moment collapses all 39,269 components into 278 buckets.

Adding the prefix-height profile splits those 278 buckets into 4,735 (a 17× jump), yet it still merges unreachable states at every *n* ≥ 4. From *n* = 7 onward, the frozen pair 0220...0 and 20020...0 shares the exact same total, moment, and height profile while sitting completely disconnected.

## Two hosts, one parity rule, and a 16-byte bottleneck

Next I turned the *n* = 14 parity obstruction into a controlled test of learned latent messages vs. concise text, following up on [my KV-cache vs. "neuralese" benchmark](/blog/kv-cache-relay-vs-neuralese/).

I randomly relabeled a 14-site even ring to hide a bipartition (two-coloring) of the 14 indices. I trained on 1,024 partitions and evaluated on 256 unseen partitions (`primary`), plus a `remix` split that rewires those same 256 partitions onto a second ring with the same bipartition. Training stopped at 500 Adam steps on three seeds (17, 29, 43) with zero test-set tuning.

The sender sees 14 split-delta examples on a GPU host and sends a 16-byte latent packet (7 neural scalars plus their mean in little-endian `float16`). The receiver decodes those scalars into a proposed subset of indices without seeing the adjacency graph or referee. An independent referee checks that the decoded subset keeps chip-count parity on all 14 move generators, and rejects the impossible target from two shuffled candidates (one reached in 32 legal moves, one built by moving a single chip to the opposite color).

Before running, I set a pass bar: at least 80% certified cases on all three seeds, beating shuffled and blank packets under one-sided paired exact tests (Bonferroni-corrected over 3 seeds × 2 controls), with ≥ 90% retention on `remix`.

| Seed | Split | Latent · 16 B | Shuffled | Blank | Concise text · 14 B | Full examples · 436 B | Exact symbolic |
| ---: | :--- | ---: | ---: | ---: | ---: | ---: | ---: |
| 17 | primary | 8 / 256 (3.1%) | 0 / 256 | 0 / 256 | 256 / 256 (100%) | 256 / 256 | 256 / 256 |
| 17 | remix | 8 / 256 (3.1%) | 0 / 256 | 0 / 256 | 256 / 256 (100%) | 256 / 256 | 256 / 256 |
| 29 | primary | 8 / 256 (3.1%) | 0 / 256 | 0 / 256 | 256 / 256 (100%) | 256 / 256 | 256 / 256 |
| 29 | remix | 8 / 256 (3.1%) | 0 / 256 | 0 / 256 | 256 / 256 (100%) | 256 / 256 | 256 / 256 |
| 43 | primary | 256 / 256 (100%) | 0 / 256 | 0 / 256 | 256 / 256 (100%) | 256 / 256 | 256 / 256 |
| 43 | remix | 256 / 256 (100%) | 0 / 256 | 0 / 256 | 256 / 256 (100%) | 256 / 256 | 256 / 256 |

**The 16-byte latent channel failed the three-seed gate.** Only seed 43 passed, hitting 256/256 (*p* = 8.64 × 10⁻⁷⁸ against both shuffled and blank controls) with 100% retention on `remix`. Seeds 17 and 29 collapsed to 8/256 (3.1%).

The 14-byte text string (a 14-character binary membership vector emitted before the bottleneck on the same examples) was both shorter (14 B vs. 16 B) and hit 100% on every seed and split. Rewiring partitions on `remix` gave identical scores on all three seeds.

## Two questions still open

At *n* = 12, total chips, circular moment, sublattice parity, and prefix-height profile still leave 39,269 - 4,735 = 34,534 unresolved component splits. I still do not have a complete necessary-and-sufficient invariant for the ring family.

On the transfer side, strict verification punishes any single flipped bit. Two of three seeds died inside the 16-byte continuous bottleneck, while the explicit 14-byte string cleared 1,536/1,536 checks across every seed and split.

## References

- Björner, Lovász, and Shor (1991), [Chip-firing games on graphs, *European Journal of Combinatorics* 12(4): 283–291](https://doi.org/10.1016/S0195-6698(13)80111-4)
- de Moura and Ullrich (2021), [The Lean 4 Theorem Prover and Programming Language, CADE-28](https://lean-lang.org/papers/lean4.pdf)
- Related: [Testing 'Neuralese' for Multi-Agent Token Costs: What I Measured](/blog/kv-cache-relay-vs-neuralese/)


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
