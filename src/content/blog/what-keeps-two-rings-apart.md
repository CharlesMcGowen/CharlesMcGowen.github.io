---
title: "What Keeps Two Rings Apart? Exact Census, Lean 4 Obstructions, and Two-Host Parity Transfer"
description: "Exploring reversible chip-splitting on finite rings: Lean 4 obstruction proofs, an exact census across 797,148 states (n = 3..12), prefix-height collisions, and a two-host neural vs. text transfer test."
pubDate: 2026-12-15
tags: ["AI & Systems", "Python"]
---

Consider a ring of *n* sites numbered `0, ..., n - 1`, where each site holds `0`, `1`, or `2` chips (`3^n` possible configurations). There is one reversible local move:

- **Split:** take a site with `2` chips and send `1` chip to its left neighbor and `1` chip to its right neighbor, provided neither neighbor already holds `2` chips.
- **Merge (reverse):** take `1` chip from each of a site's two neighbors and place `2` chips on the empty site between them.

In short, any contiguous triple `(a, 2, b)` with `a ≤ 1` and `b ≤ 1` can step to `(a + 1, 0, b + 1)` and back.

**The question:** *What keeps two rings apart?* Can we find a necessary and sufficient rule that decides whether one chip pattern can reach another, for any ring size *n*?

This note records what we have formally proved in Lean 4, what an exhaustive census up to `n = 12` (`797,148` total states) shows, and what happened when we tested whether a learned 16-byte latent packet could transmit a hidden parity obstruction between two hosts more reliably than plain text.

> *Local research record · 14–15 December 2026 · No mathematical priority claim.*

## Interactive explorer: test any pair of rings

Enter two equal-length strings of `0`, `1`, and `2` (length `3` to `16`), or click a preset below. Position `0` sits at the top and runs clockwise.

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

## 1. Two conserved quantities fall short (Lean 4)

Every legal move preserves two obvious invariants:

1. **Total chip count:** `Σ x_i`
2. **Weighted circular moment:** `Σ i · x_i (mod n)`

On a 3-site ring (`n = 3`), those two invariants completely separate all 17 connected components. Starting at `n = 4`, they stop being sufficient—and for every ring with `n ≥ 6`, there is a clean, uniform counterexample:

- **Start:** `100100...` (single chips at positions `0` and `3`)
- **Target:** `011000...` (single chips at positions `1` and `2`)

Both states are legal, both have total chip count `2`, and both have weighted sum `0 + 3 = 1 + 2 = 3 (mod n)`. Yet `100100...` has no site with `2` chips (so no forward split) and no empty site flanked by two occupied sites (so no reverse merge). It is completely frozen, so no path to `011000...` exists.

We formalized the state space, transition relation, and obstruction theorem in Lean 4 (`v4.33.1`, zero `sorry`, depending only on standard axioms `[propext, Quot.sound]`):

```lean
theorem obstruction (n : Nat) (h : 6 ≤ n) :
    legal n (chips 0 3) ∧ legal n (chips 1 2) ∧
    count (chips 0 3) n = count (chips 1 2) n ∧
    weight (chips 0 3) n % n = weight (chips 1 2) n % n ∧
    ¬ Path n (chips 0 3) (chips 1 2)
```

For even rings, there is also a **sublattice parity invariant**: because every split removes `2` chips from one site and adds `1` to each of its two neighbors (both of the opposite parity), the parity of the chip count on the even-indexed sites (`evenMass x % 2`) never changes. We proved `RingLab.parityObstruction` for `n = 14` in Lean 4 (`[propext, Quot.sound]`): whenever `evenMass x % 2 ≠ evenMass y % 2`, no legal path exists between `x` and `y`.

## 2. Exact census across `n = 3..12` (797,148 states)

To see how much structure the basic invariants miss, we ran an exhaustive Union-Find census across every ring size from `n = 3` through `n = 12` (`797,148` states total), independently cross-checking the full component-size histogram with breadth-first search (`bfs_agrees = true` for every `n`).

We also tested a stronger invariant—the **prefix-height profile**:

- For a configuration `x`, compute the running sums of `x_i - 1`, starting at `0` and omitting the final sum.
- Let `k = |Σ (x_i - 1)|` be the absolute winding number.
  - If `k = 0`, sort the heights after shifting their minimum to `0`.
  - If `k > 0`, reduce the heights modulo `k` and take the lexicographically smallest cyclic shift of the residue counts.

A legal split or merge swaps two adjacent prefix heights (with a shift by `±k` across the seam), so this multiset profile is strictly invariant along every connected component.

Even so, the exact census shows a wide gap between both invariants and the true component count:

| Ring size *n* | States (`3^n`) | Undirected edges | True components | Frozen states | Largest component | `(total, moment)` classes | `+ height profile` classes | First height collision |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | :--- |
| 3 | 27 | 12 | 17 | 9 | 3 | 17 | 17 | *none* |
| 4 | 81 | 48 | 38 | 23 | 6 | 30 | 31 | `2200` vs. `0220` |
| 5 | 243 | 180 | 88 | 53 | 10 | 47 | 70 | `02200` vs. `11110` |
| 6 | 729 | 648 | 207 | 117 | 20 | 68 | 91 | `122000` vs. `211100` |
| 7 | 2,187 | 2,268 | 491 | 255 | 42 | 93 | 275 | `0220000` vs. `2002000` |
| 8 | 6,561 | 7,776 | 1,172 | 559 | 80 | 122 | 396 | `02200000` vs. `20020000` |
| 9 | 19,683 | 26,244 | 2,811 | 1,233 | 180 | 155 | 861 | `022000000` vs. `200200000` |
| 10 | 59,049 | 87,480 | 6,760 | 2,723 | 350 | 192 | 1,255 | `0220000000` vs. `2002000000` |
| 11 | 177,147 | 288,684 | 16,286 | 6,009 | 770 | 233 | 4,238 | `02200000000` vs. `20020000000` |
| 12 | 531,441 | 944,784 | 39,269 | 13,253 | 1,512 | 278 | 4,735 | `022000000000` vs. `200200000000` |

Two takeaways stand out:

1. **Fragmentation grows fast.** At `n = 12`, `39,269` distinct connected components exist, and `13,253` states are completely frozen (size `1`). Total + moment collapses those `39,269` components into just `278` buckets.
2. **Height profiles help, but still collide.** Adding the prefix-height profile expands `278` buckets to `4,735` at `n = 12`—a 17× refinement—but still merges disconnected states at every `n ≥ 4`. Notably, from `n = 7` onward, the frozen pair `0220...0` and `20020...0` shares identical total, moment, and prefix-height profile while remaining unreachable from each other.

## 3. Two-host experiment: did the learned message survive?

Separately from the Lean proofs, we used the `n = 14` parity obstruction as a controlled benchmark for **learned latent communication vs. concise text** between two hosts (picking up directly from [my earlier KV-cache vs. "neuralese" benchmark](/blog/kv-cache-relay-vs-neuralese/)).

### Protocol

- **Hidden object:** a random relabeling of a 14-site even ring, creating a hidden bipartition (two-coloring) of the 14 indices.
- **Training & evaluation:** `1,024` partitions for training, `256` unseen partitions for evaluation (`primary`), plus a `remix` split that rewires each of the `256` unseen partitions onto a second ring with the same bipartition. Training is frozen at `500` Adam steps on each of three seeds (`17`, `29`, `43`) with no test-set parameter selection.
- **Sender → Receiver bottleneck:** the sender receives the 14 split-delta examples on a GPU host and transmits a **16-byte latent packet** (seven neural scalars plus their mean in little-endian `float16`). The receiver decodes those scalars into a proposed subset of positions—with no access to the hidden adjacency graph or the referee.
- **Independent referee:** checks that the receiver's decoded subset preserves chip-count parity on **all 14 move generators**, and that the receiver rejects the unique impossible target out of two randomly ordered candidates (one reached by `32` legal moves, the other created by moving one chip to the opposite color).
- **Pre-registered pass bar:** at least `80%` certified cases on **all three seeds**, beating shuffled and blank packets under one-sided paired exact tests (Bonferroni-corrected over 3 seeds × 2 controls), with `≥ 90%` retention on the `remix` split.

### Results (`256` unseen partitions per split)

| Seed | Split | Latent · 16 B | Shuffled | Blank | Concise text · 14 B | Full examples · 436 B | Exact symbolic |
| ---: | :--- | ---: | ---: | ---: | ---: | ---: | ---: |
| 17 | primary | 8 / 256 (3.1%) | 0 / 256 | 0 / 256 | **256 / 256** (100%) | 256 / 256 | 256 / 256 |
| 17 | remix | 8 / 256 (3.1%) | 0 / 256 | 0 / 256 | **256 / 256** (100%) | 256 / 256 | 256 / 256 |
| 29 | primary | 8 / 256 (3.1%) | 0 / 256 | 0 / 256 | **256 / 256** (100%) | 256 / 256 | 256 / 256 |
| 29 | remix | 8 / 256 (3.1%) | 0 / 256 | 0 / 256 | **256 / 256** (100%) | 256 / 256 | 256 / 256 |
| 43 | primary | **256 / 256** (100%) | 0 / 256 | 0 / 256 | **256 / 256** (100%) | 256 / 256 | 256 / 256 |
| 43 | remix | **256 / 256** (100%) | 0 / 256 | 0 / 256 | **256 / 256** (100%) | 256 / 256 | 256 / 256 |

### Verdict

**The learned 16-byte latent channel failed the pre-registered 3-seed gate.**

- Only **1 of 3 seeds** (`seed 43`) passed, hitting `256/256` (`p = 8.64 × 10⁻⁷⁸` against both shuffled and blank controls) with `100%` retention on `remix`.
- Seeds `17` and `29` collapsed to `8/256` (`3.1%`), failing the `80%` bar by a wide margin.
- Meanwhile, the **14-byte concise text message** (the 14-character binary membership string emitted by the pre-bottleneck head on the exact same examples) was both **shorter** (`14 B` vs. `16 B`) and **100% reliable** across all three seeds and both splits.

Rewiring the same partitions (`remix`) produced identical scores on every seed.

## 4. What is still open

1. **A complete reachability invariant for the ring family:** Total chips, circular moment, sublattice parity (on even *n*), and the prefix-height profile are all necessary conditions, yet even together they leave `39,269 - 4,735 = 34,534` unresolved splits at `n = 12`. Finding a clean necessary-and-sufficient characterization—or proving a structural decomposition of the frozen and non-frozen components—remains open.
2. **Reliable learned compression under hard verification:** When a downstream referee checks every move generator strictly, a single misclassified bit invalidates the certificate. Seed-to-seed variance killed the 16-byte continuous bottleneck on two out of three runs, whereas an explicit 14-byte symbolic string passed `1,536 / 1,536` checks across all seeds and splits.
