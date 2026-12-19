---
title: "Stopping a 53M-Token Agent Runaway: Context Firewalls and Pre-Spawn Admission Control"
description: "How an unguarded multi-agent run burned 53.34M tokens across 13 sessions, and the four-check admission gate (bounded handoffs, read-only fanout caps, SQLite WAL budget reservations, and canonical SHA-256 deduplication) built to stop it."
pubDate: 2026-12-15
tags: ["AI & Systems", "Security", "Python"]
---

If you let an agent runtime fork a long conversation into parallel sub-agents without guardrails, token burn doesn't grow linearly—it compounds.

On December 5, 2026, an unguarded swarm run burned **53.34 million tokens across 13 sessions** (~40.7% of them in duplicate read-only audits and no-ops), even though the actual local-first target job itself used **0 paid provider calls**.

Looking at the traces, the runaway came from three predictable systems bugs—not a model bug:

1. **Raw thread replay (`LOG_da` leakage):** Each spawned worker inherited a multi-megabyte conversation transcript (6 MB–9.9 MB) and re-sent it on every tool step.
2. **Duplicate read-only audits:** Parallel workers audited overlapping scopes with no canonical task deduplication or disjoint scope partitioning.
3. **Unbounded frontier fanout:** Read-only status checks and design audits fanned out across 3+ parallel paid frontier workers instead of running once on a single lightweight or local worker.

Every one of those is an admission-control problem. Fixing it meant putting a hard, atomic gate in front of `spawn` so no paid model call can fire until the handoff, concurrency cap, token budget, and task uniqueness are all verified.

## Context firewalls: keeping scratchpads inside their own sphere

The root mistake in naive sub-agent orchestration is **thread forking**—passing the parent's entire raw tool transcript (`LOG_da`) straight into every child. Aside from multiplying token cost, raw thread inheritance is also a **cross-agent context poisoning** vector: untrusted tool output or prompt-injection payloads sitting in one worker's scratchpad quietly propagate across every descendant.

To separate internal scratchpads from cross-agent handoffs, we modeled worker scopes with a strict boundary rule (`SharingPolicy`):

- **Internal scratchpads stay local:** Raw tool loops (`LOG_da`) never cross a worker boundary (`allow_raw_log_da = False`).
- **Only bounded, typed promotions cross the bridge:** A parent can only pass an explicit `summary`, `verified_artifact`, or `handoff` packet (`LOG_fin`), hard-capped at **`max_excerpt_chars = 3200`** (~800 tokens).

Under the hood, each active worker occupies a disjoint scope in a deterministic base-*m* tree (tracked via `JoinCutRegistry` with tree invariant `|V| - |E| = 1`, `wait_edges` cycle detection, and RFC 8785 canonical SHA-256 task digests). You don't need the topology terminology to use the pattern, though—the operational invariant is simple: **a child starts in a fresh thread with a bounded handoff packet, never a raw parent transcript.**

## Four-stage pre-spawn admission gate

Internal runners can call these checks directly, but external launchers (CLI agents, MCP bridges, ad-hoc scripts) need a single choke point. `SpawnAdmissionGate` enforces four checks in strict order inside a SQLite WAL database (`isolation_level=None`, explicit `BEGIN IMMEDIATE`):

1. **Context firewall (`SharingPolicy`):** Rejects `artifact_kind == "log_da"` and any handoff payload exceeding `3,200` characters before touching the budget or task table.
2. **Read-only fanout cap:** When `read_only=True`, limits concurrent active read-only workers per mission (`max_parallel_read_only=1` by default) so read-only checks cannot fan out across multiple paid workers.
3. **Atomic token-budget reservation:** Reserves `estimated_tokens` against both `mission_cap_tokens` and `per_sphere_cap_tokens` in a `budget_reservations` table *before* admitting the spawn. When the worker finishes, `settle()` reconciles `actual_tokens` and returns unused capacity to the mission pool; on failure or cancellation, the full reservation is released.
4. **Canonical task deduplication (`try_cut`):** Hashes `(mission_id, task_kind, canonical_inputs)` with RFC 8785 SHA-256 and rejects duplicate work without consuming budget.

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
    task_inputs={"target": "research/local_first/adapter.py"},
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

## Role-tiered routing

Admission control pairs naturally with role-tiered model routing:

- **Fast/local workers** (`ollama` / small local coders) handle repetitive reads, formatting, and mechanical edits.
- **Mid-tier scouts** handle bounded codebase exploration.
- **Frontier models** are reserved for `coordinator` planning and `critic_verifier` reviews, with explicit `max_children` and `max_concurrency` caps.

## Four rules for zero-waste swarms

1. **Never fork a multi-megabyte thread into a swarm.** Start a fresh thread and pass only a policy-approved handoff packet (`≤ 3,200` chars).
2. **Never fan out paid frontier workers on read-only audits.** Cap `read_only=True` at `1` concurrent worker or route it to a local model.
3. **Deduplicate before spending.** Canonicalize task inputs and reject duplicate spawns atomically in SQLite WAL before any model call fires.
4. **Always reserve and settle budgets.** Treat token caps like database locks—reserve up front, settle actual usage on exit, and release on failure.

This pattern solves two problems at once: it kills runaway token bills at the systems layer, and it acts as a structural firewall that stops untrusted raw context from bleeding across agent boundaries.

## Standalone Python library & CLI: `agent-budget-gate`

This admission gate is available as a standalone, zero-dependency Python `sqlite3` WAL package and CLI (`BudgetGate` / `with gate.guard(...)`) that works with any multi-agent runner:

- **Source & quickstart:** [github.com/CharlesMcGowen/agent-budget-gate](https://github.com/CharlesMcGowen/agent-budget-gate)
