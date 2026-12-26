---
title: "Stopping a 53M-Token Agent Runaway: Context Firewalls and Pre-Spawn Admission Control"
description: "How an unguarded multi-agent run burned 53 million tokens across 13 sessions, and the four-check gate built to stop it."
summary: "Tracing an unguarded multi-agent run that burned 53.34 million tokens across 13 sessions pinned the waste on three bugs: copying multi-megabyte parent chat logs into child workers, running duplicate parallel tasks, and fanning out read-only status checks across paid models. Putting one local SQLite check (published as agent-budget-gate) in front of every worker launch caps handoff notes at 3,200 characters, limits read-only checks to 1 worker at a time, reserves token budgets up front, and drops duplicate jobs."
pubDate: 2026-12-15
tags: ["AI & Systems", "Security", "Python"]
---

<figure class="wsp-fig">
  <img src="/blog/context-firewalls-and-pre-spawn-admission-control/hero_admission_gate.jpg" alt="Editorial illustration of a symmetrical brushed-brass sluice vault holding back a swirling wave of coral and parchment scrolls on the left while a single glowing mint envelope glides through on the right." />
</figure>

On December 5, 2026, an unguarded multi-agent run ate **53.34 million tokens across 13 sessions**. Roughly 40.7% went to duplicate read-only audits and no-ops. The actual target job needed 0 paid provider calls.

When I pulled the traces, the model was not the problem. Three plain bugs caused the blowup.

Every spawned worker inherited a raw parent transcript (several megabytes of raw tool logs) and re-sent it on every step. Parallel workers audited overlapping scopes because nothing checked for duplicate tasks. And read-only checks fanned out across three or more paid frontier workers instead of running once on a cheap local model.

I fixed all three by putting one atomic gate in front of `spawn`. No paid call fires until the handoff size, concurrency cap, budget, and task hash all clear.

## Stopping raw parent transcripts at the boundary

Passing a parent's raw tool transcript straight into a child thread multiplies token burn. It also poisons context: untrusted tool output or a hidden instruction sitting in one worker's scratchpad rides along into every helper it spawns.

I separated internal scratchpads from cross-agent handoffs. Raw transcripts never cross a worker boundary. A parent can only send an explicit summary, verified artifact, or handoff packet capped at 3,200 characters (roughly 800 tokens).

Each active worker stays in its own non-overlapping scope inside a simple tree tracker that blocks circular waiting and hashes task inputs to catch duplicates. You can skip the bookkeeping details and keep one plain rule: **every child starts in a fresh thread with a short handoff packet.**

## Four checks inside one SQLite WAL transaction

CLI launchers, MCP bridges, and ad-hoc scripts all need the same choke point. `SpawnAdmissionGate` runs four checks in order inside SQLite WAL (`isolation_level=None`, explicit `BEGIN IMMEDIATE`).

First, `SharingPolicy` rejects `artifact_kind == "log_da"` and any handoff over 3,200 characters before touching the budget or task tables. Second, when `read_only=True`, it caps active read-only workers per mission (`max_parallel_read_only=1` by default) so status checks cannot fan out across paid models.

Third, it reserves `estimated_tokens` against `mission_cap_tokens` and `per_sphere_cap_tokens` in `budget_reservations` before allowing the spawn. On exit, `settle()` records `actual_tokens` and refunds unused capacity; on failure or cancel, the whole reservation drops. Fourth, `try_cut` hashes `(mission_id, task_kind, canonical_inputs)` with RFC 8785 SHA-256 and drops duplicate spawns without touching the budget.

For a runnable comparison of parallel reservations and stale balance checks, see [how to share a token budget between AI agents in Python](/blog/parallel-ai-agent-token-budget-python/).

```python
from pathlib import Path
from swarm_console.spawn_admission import SpawnAdmissionGate

gate = SpawnAdmissionGate(
    Path("data/control/spawn_admission.sqlite3"),
    mission_cap_tokens=500_000,
    per_sphere_cap_tokens=150_000,
    max_parallel_read_only=1,
)

decision = gate.admit(
    mission_id="local-first-gen7",
    task_kind="implement_adapter",
    task_inputs={"target": "src/example_module.py"},
    owner_id="worker-1",
    handoff_text="Implement the offline adapter and run 5 retrieval tests.",
    artifact_kind="handoff",
    estimated_tokens=80_000,
    read_only=False,
)

if decision.allowed:
    # Run worker in a FRESH thread using ONLY decision.handoff_text (<= 3200 chars)
    gate.settle(
        decision.reservation_id,
        actual_tokens=42_000,
        outcome="completed",
    )
```

## Pairing the gate with tiered routing

Admission checks work best when models match the job. Small local workers (`ollama` and small coders) take repetitive reads, formatting, and mechanical edits. Mid-tier scouts handle bounded repo searches. I keep frontier models strictly for `coordinator` planning and `critic_verifier` checks, with hard `max_children` and `max_concurrency` caps.

## Rules I keep enforced now

Never fork a multi-megabyte thread into a swarm; pass a typed packet capped at 3,200 characters. Cap `read_only=True` at 1 concurrent worker or push it to a local model. Canonicalize task inputs and drop duplicates in SQLite WAL before spending a token. Reserve estimated budgets like database locks up front, settle actual usage on exit, and release on failure.

That shuts down runaway bills in code and keeps untrusted scratchpads trapped inside the worker that read them.

## Standalone Python package: `agent-budget-gate`

I packaged the admission gate as a zero-dependency Python `sqlite3` WAL library and CLI (`BudgetGate` and `with gate.guard(...)`) for any multi-agent runner: [github.com/CharlesMcGowen/agent-budget-gate](https://github.com/CharlesMcGowen/agent-budget-gate).

## References

- Greshake et al. (2023), [Not what you've signed up for: Indirect Prompt Injection (arXiv:2302.12173)](https://arxiv.org/abs/2302.12173)
- IETF, [RFC 8785: JSON Canonicalization Scheme (JCS)](https://datatracker.ietf.org/doc/html/rfc8785)
- SQLite, [Write-Ahead Logging documentation](https://www.sqlite.org/wal.html)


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
