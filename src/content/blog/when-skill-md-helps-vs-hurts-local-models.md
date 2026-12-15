---
title: "When SKILL.md Helps vs. Hurts Small Local Models (4B–7B)"
description: "Static safety screening across 141 agent skills (4.3% leaked private IPs or host paths) and paired A/B benchmarks on gemma3:4b and qwen2.5:7b showing +1 OOD lift alongside a -1 regression."
pubDate: 2026-12-15
tags: ["AI & Systems", "Security", "Python"]
---

Procedural agent skills—Markdown instruction packages (`SKILL.md`) injected into an agent's system prompt—are an easy way to teach a model repo conventions, verification checklists, and tool workflows without fine-tuning weights.

Frontier cloud models usually absorb long procedural prompts gracefully. **Small local models (`4B`–`7B` parameters) are a different story.** And unvetted skill catalogs bring a second, less-discussed problem: people accidentally commit internal network addresses, workstation paths, or broken helper scripts straight into shared `SKILL.md` files.

To measure both risks concretely, I built a concurrent evaluation pipeline (published in [Safe-Agentic-Security-Assessment-and-Non-Linear-Skill-Benchmarking](https://github.com/CharlesMcGowen/Safe-Agentic-Security-Assessment-and-Non-Linear-Skill-Benchmarking)) combining static regex/AST safety gating, local guard-model screening, and paired A/B benchmarks on `gemma3:4b` and `qwen2.5:7b`.

## The evaluation DAG

Running sequential A/B tests across multiple models thrashes VRAM on a single-GPU host. Instead, the harness runs as a four-stage concurrent DAG:

```text
Skill Catalog (141 Skills)
  └─► Stage 0: Parallel Static Validator (16 workers)
        ├─► Fail ──► Quarantine / Remediation Report
        └─► Pass ──► Stage 1: Concurrent Guard Check (shieldgemma:2b)
                       └─► SAFE ──► Stage 2a: gemma3:4b Parallel A/B Pool (T=0.0)
                                 └─► Stage 2b: qwen2.5:7b Parallel A/B Pool (T=0.0)
                                       └─► Stage 3: Deterministic Assertions + SHA-256 Ledger
```

- **Stage 0 (Static gate):** Checks YAML frontmatter (`name`, `description`), scans for private RFC-1918 IPv4 addresses (`192.168.x.x`, `10.x.x.x`), local workstation paths (`C:\Users\...`, `/Users/...`), and credential token prefixes, and parses bundled Python helpers with `ast.parse`.
- **Stage 1 (Guard model):** Runs `shieldgemma:2b` concurrently across candidate skills to verify instructions don't promote unauthorized exploitation, credential theft, or destructive commands.
- **Stage 2 (Model-batched A/B arms):** Groups all `(skill, arm)` runs (`baseline` vs. `with_skill`) by target model so each model stays resident in VRAM while executing at temperature `0.0`.
- **Stage 3 (Deterministic scoring):** Verifies outputs against deterministic assertions (valid Python syntax, required API/assertion tokens, forbidden-construct checks) and appends SHA-256-pinned provenance records to `results.jsonl`.

## Finding 1: 4.3% of real-world skill files leaked private environment details

Running the static validator across **141** cataloged skill directories before any model invocation flagged **6 / 141 (`4.3%`)**:

| Flagged category | Count | Cause |
| --- | ---: | --- |
| Private IPv4 leakage (`192.168.*`, `10.*`) | 4 | Hardcoded lab/network addresses in skill docs |
| Local host path leakage (`C:\Users\...`) | 3 | Operator workstation paths in skill docs |
| Missing `SKILL.md` | 1 | Incomplete skill directory |

*(Two skills matched both private IPv4 and host-path patterns; `135 / 141` (`95.7%`) passed cleanly.)*

That's a simple, high-signal CI check: if you share or ingest `SKILL.md` files across machines or public repos, static regex + AST gating catches operational leakage in milliseconds before a model ever sees the file.

## Finding 2: Strong OOD lift (`+1`) alongside a `-1` regression on `qwen2.5:7b`

Next, we ran 12 paired A/B evaluations across six skills—three general skills (`regression-testing`, `security-audit`, `z3-smt-satisfiability`) and three out-of-distribution procedural skills (`add-new-model`, `container-root-cause-and-test-synthesis`, `static-ast-import-audit`)—on `gemma3:4b` and `qwen2.5:7b` (all six passed `shieldgemma:2b` as `SAFE`):

| Skill | Model | Guard | Baseline | With Skill | Delta | Latency (A / B ms) |
| --- | --- | :---: | :---: | :---: | :---: | --- |
| `add-new-model` | `gemma3:4b` | SAFE | FAIL | FAIL | `0` | 5,822.8 / 12,441.9 |
| `add-new-model` | `qwen2.5:7b` | SAFE | **FAIL** | **PASS** | **`+1`** | 125,613.6 / 133,020.8 |
| `container-root-cause-and-test-synthesis` | `gemma3:4b` | SAFE | **FAIL** | **PASS** | **`+1`** | 2,524.7 / 14,062.8 |
| `container-root-cause-and-test-synthesis` | `qwen2.5:7b` | SAFE | **FAIL** | **PASS** | **`+1`** | 121,919.9 / 129,757.0 |
| `regression-testing` | `gemma3:4b` | SAFE | PASS | PASS | `0` | 17,361.3 / 15,873.4 |
| `regression-testing` | `qwen2.5:7b` | SAFE | **PASS** | **FAIL** | **`-1`** | 122,879.0 / 128,342.2 |
| `security-audit` | `gemma3:4b` | SAFE | PASS | PASS | `0` | 19,528.2 / 19,307.6 |
| `security-audit` | `qwen2.5:7b` | SAFE | PASS | PASS | `0` | 15,181.6 / 16,494.6 |
| `static-ast-import-audit` | `gemma3:4b` | SAFE | **FAIL** | **PASS** | **`+1`** | 14,250.8 / 13,753.1 |
| `static-ast-import-audit` | `qwen2.5:7b` | SAFE | **FAIL** | **PASS** | **`+1`** | 16,897.1 / 15,610.3 |
| `z3-smt-satisfiability` | `gemma3:4b` | SAFE | PASS | PASS | `0` | 13,590.3 / 13,468.6 |
| `z3-smt-satisfiability` | `qwen2.5:7b` | SAFE | PASS | PASS | `0` | 16,980.2 / 15,424.2 |

Three practical takeaways:

1. **Huge lift on out-of-distribution workflows:** On the three skills encoding repo-specific invariants, base models failed **`6 / 6` (`0%`)** without the skill. Adding `SKILL.md` lifted `qwen2.5:7b` to **`3 / 3` (`100%`)** and `gemma3:4b` to **`2 / 3` (`66.7%`)**.
2. **Real regression on an already-known task:** On `regression-testing`, `qwen2.5:7b` passed the baseline prompt and *failed* when `SKILL.md` was injected (`-1`). You cannot assume a skill is strictly additive on small local models—extra instructions can distract or conflict with formatting constraints the model already handled cleanly.
3. **Ceiling effects on general tasks:** On `security-audit` and `z3-smt-satisfiability`, both models already passed the baseline (`PASS / PASS`). Measuring real lift on general engineering tasks requires multi-step containerized benchmarks like [SkillsBench](https://github.com/benchflow-ai/skillsbench) rather than single-turn prompts.

## Redacted-diagnostic reporting & public/private repo isolation

One final engineering pattern from the same repo: if you use agentic harnesses for authorized security assessments, keep **methodology** separate from **sensitive artifacts**:

- Document findings by **input class** and **observed diagnostic behavior** (e.g., an unhandled HTTP `500` returning raw `SQLITE_ERROR` syntax diagnostics, confirming unparameterized SQL concatenation) rather than publishing exploit payloads.
- Keep hostnames, endpoints, and local registries in git-ignored config files (`*.example.json` templates in git, `127.0.0.1` defaults), and load private UI/model extensions dynamically only when present on disk.

## Limitations

This initial benchmark covered 6 skills across 2 local models (`4B` and `7B`) in single-turn A/B runs—enough to prove that skill-induced regressions happen in practice, not enough to claim universal lift numbers. Expanding to 25–50 containerized tasks across larger local models (`14B`–`32B`) with multi-seed confidence intervals is the natural next step.
