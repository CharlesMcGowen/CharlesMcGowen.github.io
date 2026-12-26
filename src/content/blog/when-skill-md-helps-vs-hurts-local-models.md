---
title: "When SKILL.md Helps vs. Hurts Small Local Models"
description: "Screening 141 agent instruction packs caught private network addresses and home folder paths, and small paired tests showed extra instructions can fix project tasks while hurting a basic one."
summary: "Screening 141 agent SKILL.md folders with fast offline checks flagged 6 folders leaking private local network addresses, personal home folder paths, or missing files before any model loaded. Across 12 paired single-turn tests on gemma3:4b and qwen2.5:7b, adding project-specific guides lifted cold 0-for-6 scores to 3 of 3 on qwen2.5:7b and 2 of 3 on gemma3:4b, while extra instructions caused qwen2.5:7b to fail a basic regression-testing question it passed on its own."
pubDate: 2026-12-15
tags: ["AI & Systems", "Security", "Python"]
---

<figure class="wsp-fig">
  <img src="/blog/when-skill-md-helps-vs-hurts-local-models/hero_skill_weight.jpg" alt="Editorial illustration of a delicate origami lantern vessel floating a single glowing mint note on the left, beside an identical vessel buckling under a towering stack of coral and gold books on the right." />
</figure>

A `SKILL.md` file is a plain-text instruction pack dropped into an AI agent's starting prompt. It teaches repository habits, checklists, and tool workflows without changing model weights.

Large cloud models absorb long instruction packs smoothly. Small local models in the four-to-seven-billion-weight range have far less breathing room. Worse, when people share unvetted instruction folders, private network addresses, personal home folder paths, and broken helper scripts slip straight into `SKILL.md`.

To test both problems at once, I built a small evaluation harness in [Safe-Agentic-Security-Assessment-and-Non-Linear-Skill-Benchmarking](https://github.com/CharlesMcGowen/Safe-Agentic-Security-Assessment-and-Non-Linear-Skill-Benchmarking) and ran it across 141 instruction packs plus paired trials on `gemma3:4b` and `qwen2.5:7b`.

## Running safety checks before loading any model

Loading and unloading two different local models back to back wastes time on a single graphics card. Instead, the harness works like a four-gate hallway.

<figure class="wsp-fig">
  <img src="/blog/when-skill-md-helps-vs-hurts-local-models/art_four_stage_gate.jpg" alt="Editorial illustration of a row of four glowing brushed-brass inspection arches guiding cream instruction cards forward while setting aside a few coral-flagged cards before they reach the testing chamber." loading="lazy" />
  <figcaption>The four-step filter: fast text checks catch leaks and broken helper scripts first, a tiny safety model screens intent second, paired tests keep each local model loaded in turn, and fixed checks score the results.</figcaption>
</figure>

First, fast offline checks inspect each folder for required header fields, private network addresses, personal home folder paths, secret token prefixes, and valid Python syntax inside any bundled helper script.

Second, a small safety model (`shieldgemma:2b`) reads passing packs to flag instructions pushing risky exploitation, credential theft, or destructive commands.

Third, every surviving test runs in paired batches (once without the instruction pack and once with it), keeping each target model loaded in memory instead of swapping back and forth. Finally, automatic checks verify valid syntax, required elements, and banned patterns, writing tamper-evident results to disk.

## Six of 141 skill folders leaked private machine details

Before calling any language model at all, the offline check flagged **six out of 141 folders**. Four contained private network addresses left over from local lab notes, three contained personal home folder paths, and one was missing its `SKILL.md` file altogether (two folders tripped both the address and path checks).

The other 135 folders passed cleanly. Running that check automatically takes fractions of a second and keeps private details out of public repositories and shared prompts.

## One instruction pack fixed repo tasks and broke a basic one

Next came twelve paired tests across six approved skills on `gemma3:4b` and `qwen2.5:7b`. Three covered general topics (`regression-testing`, `security-audit`, and `z3-smt-satisfiability`), while three taught project-specific habits (`add-new-model`, `container-root-cause-and-test-synthesis`, and `static-ast-import-audit`).

On the three project-specific tasks, both models failed **all six cold attempts** without instructions. Adding the matching guide lifted `qwen2.5:7b` to three out of three and `gemma3:4b` to two out of three.

Then `regression-testing` flipped the other way. On that prompt, `qwen2.5:7b` passed on its own and *failed* once the extra instruction pack went in. Small local models can stumble when extra rules collide with simple formatting habits the model already got right.

Meanwhile, both models passed `security-audit` and `z3-smt-satisfiability` with or without the guide. Single-turn questions cannot show improvement on skills a model already knows; measuring real lift requires multi-step tasks like [SkillsBench](https://github.com/benchflow-ai/skillsbench).

## Keeping security write-ups separate from private setup

A second habit from the same repository carries over to any testing toolkit. Describe findings by issue type and observable behavior (for example, an unhandled server error revealing raw database syntax) instead of pasting exploit strings.

Keep machine addresses, endpoints, and private registries inside ignored local config files. Commit safe example templates pointing to localhost, and load private overrides only when present.

## What this small pilot cannot prove

Testing six skills on two small local models in single-turn runs demonstrates one concrete risk: extra instructions can cause regressions on things a model already knew. Larger claims need dozens of multi-step containerized tasks across mid-sized models and repeated runs.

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
  .wsp-fig figcaption {
    margin-top: .65rem;
    font-size: .88rem;
    line-height: 1.45;
    color: var(--muted);
  }
</style>
