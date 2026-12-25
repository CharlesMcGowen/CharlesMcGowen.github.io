---
title: "When SKILL.md Helps vs. Hurts Small Local Models (4B–7B)"
description: "Static safety screening across 141 agent skills (4.3% leaked private IPs or host paths) and paired A/B benchmarks on gemma3:4b and qwen2.5:7b showing +1 OOD lift alongside a -1 regression."
pubDate: 2026-12-15
tags: ["AI & Systems", "Security", "Python"]
---

<figure class="wsp-fig">
  <img src="/blog/when-skill-md-helps-vs-hurts-local-models/hero_skill_weight.jpg" alt="Editorial illustration of a delicate origami lantern vessel floating a single glowing mint note on the left, beside an identical vessel buckling under a towering stack of coral and gold books on the right." />
</figure>

A `SKILL.md` file is a Markdown instruction pack dropped into an agent's system prompt. It teaches repo conventions, checklists, and tool workflows without touching model weights.

Big cloud models soak up long instruction packs fine. Small local models (4B to 7B parameters) do not. Worse, when people share unvetted skill folders, they accidentally commit private IP addresses, workstation paths, and broken helper scripts straight into `SKILL.md`.

I wanted numbers on both problems, so I built a parallel harness in [Safe-Agentic-Security-Assessment-and-Non-Linear-Skill-Benchmarking](https://github.com/CharlesMcGowen/Safe-Agentic-Security-Assessment-and-Non-Linear-Skill-Benchmarking). It runs static regex and AST checks, a local guard model, and paired A/B tests on `gemma3:4b` and `qwen2.5:7b`.

## Keeping two models off the same GPU thrash loop

Running paired A/B tests back to back across different models forces constant VRAM reloads on a single GPU. I wired the harness as a four-stage DAG instead:

```text
Skill Catalog (141 Skills)
  └─► Stage 0: Parallel Static Validator (16 workers)
        ├─► Fail ──► Quarantine / Remediation Report
        └─► Pass ──► Stage 1: Concurrent Guard Check (shieldgemma:2b)
                       └─► SAFE ──► Stage 2a: gemma3:4b Parallel A/B Pool (T=0.0)
                                 └─► Stage 2b: qwen2.5:7b Parallel A/B Pool (T=0.0)
                                       └─► Stage 3: Deterministic Assertions + SHA-256 Ledger
```

First, Stage 0 checks YAML frontmatter (`name` and `description`), scans for private RFC-1918 IPv4 addresses (`192.168.x.x`, `10.x.x.x`), workstation paths (`C:\Users\...`, `/Users/...`), and credential token prefixes, then runs `ast.parse` on any bundled Python helpers.

Next, `shieldgemma:2b` screens each passing skill to make sure the text does not push unauthorized exploitation, credential theft, or destructive commands.

In Stage 2, I batch all `(skill, arm)` pairs (`baseline` vs. `with_skill`) by target model so each model stays loaded in VRAM at temperature 0.0. Stage 3 scores outputs with deterministic assertions (valid Python syntax, required API tokens, forbidden constructs) and appends SHA-256-pinned records to `results.jsonl`.

## Six out of 141 skill files leaked private machine details

Before firing a single model call, the static validator flagged 6 of 141 cataloged skill directories (4.3%).

| Flagged category | Count | Cause |
| --- | ---: | --- |
| Private IPv4 leakage (`192.168.*`, `10.*`) | 4 | Hardcoded lab/network addresses in skill docs |
| Local host path leakage (`C:\Users\...`) | 3 | Operator workstation paths in skill docs |
| Missing `SKILL.md` | 1 | Incomplete skill directory |

Two skills tripped both the IPv4 and host-path checks. The other 135 (95.7%) passed cleanly. Catching that in CI takes milliseconds and stops internal host details from leaking into public repos or shared prompts.

## The skill file that fixed repo tasks and broke a basic one

Next I ran 12 paired A/B tests across 6 skills on `gemma3:4b` and `qwen2.5:7b`. Three were general skills (`regression-testing`, `security-audit`, `z3-smt-satisfiability`) and three were repo-specific workflows (`add-new-model`, `container-root-cause-and-test-synthesis`, `static-ast-import-audit`). All six passed `shieldgemma:2b` as `SAFE`.

| Skill | Model | Guard | Baseline | With Skill | Delta | Latency (A / B ms) |
| --- | --- | :---: | :---: | :---: | :---: | --- |
| `add-new-model` | `gemma3:4b` | SAFE | FAIL | FAIL | 0 | 5,822.8 / 12,441.9 |
| `add-new-model` | `qwen2.5:7b` | SAFE | FAIL | PASS | +1 | 125,613.6 / 133,020.8 |
| `container-root-cause-and-test-synthesis` | `gemma3:4b` | SAFE | FAIL | PASS | +1 | 2,524.7 / 14,062.8 |
| `container-root-cause-and-test-synthesis` | `qwen2.5:7b` | SAFE | FAIL | PASS | +1 | 121,919.9 / 129,757.0 |
| `regression-testing` | `gemma3:4b` | SAFE | PASS | PASS | 0 | 17,361.3 / 15,873.4 |
| `regression-testing` | `qwen2.5:7b` | SAFE | PASS | FAIL | -1 | 122,879.0 / 128,342.2 |
| `security-audit` | `gemma3:4b` | SAFE | PASS | PASS | 0 | 19,528.2 / 19,307.6 |
| `security-audit` | `qwen2.5:7b` | SAFE | PASS | PASS | 0 | 15,181.6 / 16,494.6 |
| `static-ast-import-audit` | `gemma3:4b` | SAFE | FAIL | PASS | +1 | 14,250.8 / 13,753.1 |
| `static-ast-import-audit` | `qwen2.5:7b` | SAFE | FAIL | PASS | +1 | 16,897.1 / 15,610.3 |
| `z3-smt-satisfiability` | `gemma3:4b` | SAFE | PASS | PASS | 0 | 13,590.3 / 13,468.6 |
| `z3-smt-satisfiability` | `qwen2.5:7b` | SAFE | PASS | PASS | 0 | 16,980.2 / 15,424.2 |

On the three repo-specific skills, both base models bombed **6 of 6 attempts** (0%) without instructions. Adding `SKILL.md` lifted `qwen2.5:7b` to 3/3 (100%) and `gemma3:4b` to 2/3 (66.7%).

Then `regression-testing` went the other way. On that prompt, `qwen2.5:7b` passed cold and failed once I injected `SKILL.md` (-1). Small local models choke on extra rules when those rules fight formatting constraints the model already handled on its own.

Meanwhile, `security-audit` and `z3-smt-satisfiability` hit a ceiling. Both models passed both arms. Single-turn prompts cannot measure lift on tasks the model already knows; that needs multi-step containerized benchmarks like [SkillsBench](https://github.com/benchflow-ai/skillsbench).

## Keeping methodology separate from private lab state

One pattern from the same repo carries over to any security harness. Report findings by input class and observed diagnostic behavior (for instance, an unhandled HTTP 500 returning raw `SQLITE_ERROR` text, which confirms unparameterized SQL concatenation) instead of pasting exploit payloads.

Keep hostnames, endpoints, and local registries in git-ignored config files. Commit `*.example.json` templates with `127.0.0.1` defaults, and load private extensions only when they exist on disk.

## What this run cannot prove

Six skills and two small models (4B and 7B) in single-turn runs prove that skill files can cause regressions. That is all. I cannot claim universal lift numbers until I expand this to 25 to 50 containerized tasks across 14B to 32B models with multi-seed confidence intervals.

## References

- Zeng et al. (2024), [ShieldGemma: Generative AI Content Moderation Based on Gemma (arXiv:2407.21772)](https://arxiv.org/abs/2407.21772)
- Greshake et al. (2023), [Not what you've signed up for: Indirect Prompt Injection (arXiv:2302.12173)](https://arxiv.org/abs/2302.12173)
- IETF, [RFC 1918: Address Allocation for Private Internets](https://datatracker.ietf.org/doc/html/rfc1918)
- BenchFlow AI, [SkillsBench](https://github.com/benchflow-ai/skillsbench)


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
