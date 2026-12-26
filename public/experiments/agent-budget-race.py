"""Compare synchronized stale reads with atomic agent-budget-gate reservations.

Run after installing agent-budget-gate from its public source repository.
This experiment is offline and makes no model or network calls.
"""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Barrier

from agent_budget_gate import BudgetGate


def stale_reads():
    read_barrier = Barrier(2)

    def worker(_):
        observed_remaining = 1_000
        # Both workers read the same balance before either can proceed.
        read_barrier.wait()
        return 600 if 600 <= observed_remaining else 0

    with ThreadPoolExecutor(max_workers=2) as pool:
        return list(pool.map(worker, range(2)))


def atomic_reservations(gate, trial):
    start_barrier = Barrier(2)

    def worker(i):
        start_barrier.wait()
        return gate.admit(
            run_id=f"trial-{trial}",
            worker_id=f"agent-{i}",
            task_type="inspect",
            # Distinct tasks ensure the budget check decides the outcome.
            task_inputs={"agent": i},
            handoff=f"Inspect example {i}.",
            estimated_tokens=600,
        )

    with ThreadPoolExecutor(max_workers=2) as pool:
        return list(pool.map(worker, range(2)))


def main():
    trials = 100
    with TemporaryDirectory() as folder:
        gate = BudgetGate(
            Path(folder) / "budget.sqlite3",
            run_cap_tokens=1_000,
            per_worker_cap_tokens=1_000,
        )
        for i in range(trials):
            naive = stale_reads()
            decisions = atomic_reservations(gate, i)
            committed = gate.status(f"trial-{i}")["committed_tokens"]
            assert sum(naive) == 1_200
            assert sum(decision.allowed for decision in decisions) == 1
            assert committed == 600

    print(f"Trials: {trials}")
    print("Forced stale reads: 1,200 tokens approved in each trial")
    print("SQLite reservations: 1 agent admitted, 600 tokens committed in each trial")
    print("Model calls: 0")


if __name__ == "__main__":
    main()
