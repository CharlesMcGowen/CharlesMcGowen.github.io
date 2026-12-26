---
title: "How to Share a Token Budget Between Parallel AI Agents in Python"
description: "A runnable Python example using SQLite reservations to coordinate parallel AI agents, with an interactive race-condition demo and limits to watch."
summary: "Two parallel agents can each see 1,000 tokens available and both reserve 600. In 100 offline trials with deliberately synchronized reads, that check approved 1,200 every time. A SQLite transaction admitted one 600-token reservation per trial. The example and source code show what the gate controls and where actual provider charges still need separate accounting."
pubDate: 2026-12-26
tags: ["AI & Systems", "Python"]
---

Two AI agents are about to start work. Their shared run has **1,000 tokens** left. Each agent estimates it needs 600.

Agent A checks the balance and sees 1,000. Agent B checks at almost the same time and sees the same number. Each request fits. Both start, and the run has approved 1,200 tokens of work against a 1,000-token budget.

This is a race over a shared resource. I ran into the broader cost problem while investigating an [agent run that used 53.34 million tokens across 13 sessions](/blog/context-firewalls-and-pre-spawn-admission-control/). That earlier investigation involved copied transcripts and duplicate work as well as budget control. This article isolates the budget question in a small offline experiment.

**[Try the interactive example](/experiments/agent-token-budget/)** to change the two requests and see what happens when the checks share a stale balance or reserve tokens one at a time. It runs in your browser and makes no model calls.

## The check has to include the reservation

The unsafe sequence looks like this.

| Step | Agent A | Agent B |
| --- | --- | --- |
| 1 | Reads 1,000 remaining | Reads 1,000 remaining |
| 2 | Approves a 600-token request | Approves a 600-token request |
| 3 | Starts work | Starts work |

The useful question is how much remains **after accounting for work already admitted**. A reservation is a promise to hold capacity for a worker while it runs.

For this example, the gate treats available capacity as the run cap minus settled usage and active estimates. With a single shared transaction, the first worker reserves 600. The second sees only 400 available and is denied. Once the first worker reports its actual usage, the reservation can be reconciled and the remaining capacity recalculated.

Who gets admitted depends on which transaction enters first. Neither worker gets priority from being called A or B.

## A runnable Python example

I extracted the reservation gate into [agent-budget-gate](https://github.com/CharlesMcGowen/agent-budget-gate), a small library that uses Python's standard-library SQLite module. Install it from the public source checkout.

```bash
git clone https://github.com/CharlesMcGowen/agent-budget-gate.git
cd agent-budget-gate
python -m pip install .
```

The following example uses a temporary database and simulated requests. No API key or model provider is involved.

```python
from pathlib import Path
from tempfile import TemporaryDirectory

from agent_budget_gate import BudgetGate

with TemporaryDirectory() as folder:
    gate = BudgetGate(
        Path(folder) / "budget.sqlite3",
        run_cap_tokens=1_000,
        per_worker_cap_tokens=1_000,
    )

    for agent in ("A", "B"):
        decision = gate.admit(
            run_id="example-run",
            worker_id=agent,
            task_type="inspect",
            task_inputs={"agent": agent},
            handoff=f"Inspect example {agent}.",
            estimated_tokens=600,
        )
        print(agent, decision.allowed, decision.reason)
```

The first request is admitted. The second returns `run_token_cap_exceeded:1200>1000`. These tasks have different inputs, so the budget check decides the result. Using identical task inputs would also trigger the package's duplicate-task check.

The library opens a SQLite write transaction with `BEGIN IMMEDIATE`, checks the run's current commitments and records the reservation before committing. SQLite allows one writer at a time. Another writer has to wait or encounter a lock error, so a failed admission transaction should stop that launch. See the [SQLite transaction documentation](https://www.sqlite.org/lang_transaction.html) and [isolation guide](https://www.sqlite.org/isolation.html).

## What happened in 100 offline trials

The example above is sequential so the result is easy to read. I also tested two Python threads competing for the same 1,000-token budget. Each asked for 600.

For the stale-read comparison, a synchronization barrier deliberately made both threads read the same 1,000-token balance before either could proceed. For the reservation comparison, the threads started together and each called `gate.admit()` with distinct task inputs.

| Setup | Result in each of 100 trials |
| --- | --- |
| Forced stale reads | Both requests passed, approving 1,200 tokens |
| SQLite reservations | One request passed, committing 600 tokens |

This is a controlled demonstration of one ordering, not an estimate of how often a real application will hit a race. The test made **zero model calls** and measured approved estimates, not a bill. It does not establish performance or correctness for every workload.

[Download the experiment script](/experiments/agent-budget-race.py) and run it with the source installation above using `python agent-budget-race.py`. The [package's own tests](https://github.com/CharlesMcGowen/agent-budget-gate/blob/449e0faadfb80ebb0de7b666fa9ccc50099eec79/tests/test_budget_gate.py) also include a ten-thread reservation test.

## What happens after a worker starts?

A reservation is an estimate, so the rest of the accounting matters.

1. **Settle real usage.** When the provider reports usage, call `gate.settle(reservation_id, actual_tokens=...)`. If the worker used less than reserved, the difference becomes available for another admission.
2. **Count failed calls and retries.** A provider may charge for a call even if your worker raises an exception or times out. If an exception escapes the package's context manager with no nonzero usage recorded, it releases the reservation as a zero-usage failure. If usage was recorded, it settles that amount. For an uncertain charge, use an accounting path that tracks and reconciles it instead of assuming zero.
3. **Treat expiration carefully.** Reservations have a lease, 900 seconds by default. The library expires a stale reservation when a later gate operation checks it. If the original worker is still running, releasing that capacity can allow another worker to start. Set the lease to cover the work and reconcile uncertain jobs before reusing the budget.
4. **Enforce actual limits at the provider and application layers.** A 600-token estimate does not stop an API response, retry or concurrent process that bypasses the gate from consuming more. Bound input and output, route every relevant call through the same control, and reconcile against provider usage. Token counts also do not directly equal currency costs when models and rates differ.

SQLite is a practical fit for cooperating processes on one machine. Its [WAL documentation](https://www.sqlite.org/wal.html) describes the same-host requirement and the tradeoffs of its write-ahead log. For workers spread across machines, choose a shared transactional service designed for that deployment and recheck the same reservation invariant.

## The useful boundary

The budget check belongs before the agent starts. Reserve an estimate, run the work only if admitted, then settle what actually happened. Keep uncertain charges visible rather than quietly returning that capacity.

The [interactive version](/experiments/agent-token-budget/) shows the scheduling problem. The [source repository](https://github.com/CharlesMcGowen/agent-budget-gate) contains the implementation, and the [earlier case study](/blog/context-firewalls-and-pre-spawn-admission-control/) explains the runaway run that prompted it.
