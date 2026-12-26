---
title: "What Keeps Two Rings Apart? A Chip-Splitting Puzzle and a Tiny Text Test"
description: "An interactive ring puzzle, a census across nearly eight hundred thousand board positions, machine-checked proofs in Lean 4, and a two-computer test where plain text beat a learned packet."
summary: "Enumerating all 797,148 legal configurations of a reversible chip-splitting ring puzzle from 3 to 12 spots revealed 39,269 disconnected components and over 13,000 frozen states at size 12, with Lean 4 proofs certifying obstructions that share identical chip totals and circular moments. When two machines had to transmit a hidden 14-spot alternating parity split to pass a strict move verifier, a 14-byte plain-text bitstring scored 1,536 of 1,536 across all three runs while a 16-byte learned float packet collapsed to 8 of 256 on two of three runs."
pubDate: 2026-12-15
tags: ["AI & Systems", "Python"]
---

<figure class="wsp-fig">
  <img src="/blog/what-keeps-two-rings-apart/hero_two_rings.jpg" alt="Editorial illustration of two ornate brushed-brass circular rings dotted with gold, mint, and lavender beads, separated by a translucent crystalline barrier with coral-lit edges." />
</figure>

Picture a circle of spots numbered clockwise around a ring. Each spot holds zero, one, or two chips. Only one reversible move is allowed.

A split picks a spot with two chips and hands one chip to each neighbor, provided neither neighbor already holds two. Running the move backward merges one chip from each neighbor onto an empty spot between them.

I wanted to know what keeps two ring setups permanently cut off from each other. Below is an interactive board you can test yourself, what showed up across nearly eight hundred thousand ring states, what Lean 4 confirmed automatically, and what happened when two machines tried to send a hidden ring rule as a tiny learned packet instead of plain text.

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

## Two simple rules stop working at four spots

Every legal move preserves two easy checks: the total number of chips on the ring, and a circular balance score calculated by adding up each chip's position around the circle.

On a tiny three-spot ring, those two checks sort all seventeen separate groups of reachable boards cleanly. Starting at four spots, cracks appear. By six spots and up, one single counterexample breaks those checks for every ring size.

Try the "Lean obstruction" preset in the board above. Start with single chips at positions 0 and 3 (`100100`). Aim for single chips at positions 1 and 2 (`011000`). Both boards are legal, both hold two chips, and both share the exact same balance score. Yet `100100` has no pair to split and no empty gap with chips on both sides to merge. It sits permanently frozen. I checked that proof inside Lean 4 with zero shortcuts or extra assumptions.

Even-sized rings lock down a third property. Every split pulls two chips off one spot and hands one to each neighboring spot of the opposite color (alternating around the ring). That means the even-or-odd count of chips sitting on even-numbered positions can never flip, a separate impossibility rule also confirmed in Lean 4 for a fourteen-spot ring.

## Counting nearly eight hundred thousand boards

To measure how fast the puzzle splinters, I counted every legal board from three spots up through twelve spots (797,148 configurations in total) and double-checked every group size with a second search algorithm.

As rings grow, disconnected islands multiply fast. A three-spot ring splits into seventeen groups with nine frozen boards. A six-spot ring already has over two hundred groups and more than a hundred frozen boards. By twelve spots, there are nearly forty thousand separate groups (39,269) and more than thirteen thousand completely frozen boards.

Total chips plus circular balance lumps all thirty-nine thousand groups into just 278 buckets. Adding a stronger shortcut rule based on running chip heights around the circle splits those into 4,735 buckets, a huge improvement that still misses thousands of splits. Starting at seven spots, the frozen pair `0220000` and `2002000` (try the "Height collision" button above) passes all three checks identically while remaining completely cut off from each other.

## Two machines, one hidden ring rule, and a tiny message

I turned the fourteen-spot even-ring parity lock into a message-passing test between two computers, following up on [my cache handoff post](/blog/kv-cache-relay-vs-neuralese/).

By scrambling the numbering of the fourteen spots, the puzzle hid which spots shared the same alternating color. The sending machine studied fourteen move examples on over a thousand training scrambles and tried to tell a receiving machine the hidden color split for 256 brand-new scrambles (plus a rewired version keeping the same color pattern). One setup sent a 16-byte learned packet of floating-point numbers. The other sent a 14-byte plain text string of zeros and ones labeling each spot.

An independent referee checked whether the receiver's answer held across every legal move and spotted an impossible target hidden beside a valid one. Before running, the pass bar required clearing at least four out of five unseen tests on all three random training runs while clearly beating blank and scrambled noise.

<figure class="wsp-fig">
  <img src="/blog/what-keeps-two-rings-apart/art_text_vs_packet.jpg" alt="Editorial illustration of two relay pedestals connected by two lanes: on top, crisp mint and cream beads glide straight through a golden arch; on the bottom, a blurry frosted coral crystal wobbles and sparks short of the arch." loading="lazy" />
  <figcaption>A strict verifier leaves zero margin for a slightly blurry message. The crisp 14-byte plain text label passed every single run, while the 16-byte learned packet collapsed on two of three runs.</figcaption>
</figure>

**The 16-byte learned packet failed the three-run test.** One random run hit a perfect score on both splits, while the other two collapsed to only 8 out of 256. The plain 14-byte text string was actually shorter than the learned packet and scored perfectly on every single run and split (1,536 out of 1,536 checks).

## Two questions still left open

Even with chip count, circular balance, alternating parity, and running height combined, twelve-spot rings still hide over thirty-four thousand unresolved splits. There is still no single clean shortcut rule that decides reachability for every ring size.

On the communication side, strict verification punishes even a tiny error. When a hidden pattern fits inside fourteen plain characters, sending those characters beats squeezing it through a blurry learned bottleneck.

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
  .wsp-fig figcaption {
    margin-top: .65rem;
    font-size: .88rem;
    line-height: 1.45;
    color: var(--muted);
  }
</style>
