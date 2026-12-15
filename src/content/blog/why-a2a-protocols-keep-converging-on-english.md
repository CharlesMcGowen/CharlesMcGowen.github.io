---
title: "Agent-to-Agent Languages: Why Production Systems Still Speak Structured English"
description: "From FIPA-ACL and emergent communication papers to MCP, ACP, A2A, and ANP — why production multi-agent systems keep separating lab languages from plain English and deterministic code."
pubDate: 2026-12-15
tags: ["AI & Systems"]
---

In [my previous post on KV-cache handoffs vs. "neuralese"](/blog/kv-cache-relay-vs-neuralese/), the punchline was simple: sharing a KV cache between two calls to the same base model is prefix caching, not a new agent language.

That raises a broader question that keeps coming up in multi-agent engineering: why have thirty years of agent communication research—from formal logic languages to learned neural tokens—not replaced plain English and JSON in production?

Every time you wire two agents together, English feels redundant. Two models spend tokens formatting prose, re-parsing JSON, and restating instructions when you *could* invent a tighter wire language or pass continuous hidden states. Yet whenever a system moves out of a benchmark harness and into real software with mixed models, tool permissions, and human operators, it converges right back on **structured English inside strict schemas**.

Looking at the public literature shows why.

## Three waves of agent-to-agent communication

Multi-agent communication splits cleanly into three eras, each solving a different constraint:

| Wave | Examples | Core idea | Why it stalls or succeeds in production |
| --- | --- | --- | --- |
| **Formal symbolic ACLs** (1990s–2024) | KQML, IEEE FIPA-ACL | Explicit performatives (`inform`, `request`, `propose`) bound to formal ontologies | Great formal guarantees, high ontology-alignment maintenance cost |
| **Emergent & continuous latent languages** (research) | MARL signaling, Coconut, CODI, KV handoffs | Learned discrete codes or continuous hidden-state trajectories | Strong in closed/same-model benchmarks; fragile across model families and hard to audit |
| **Modern web/JSON agent protocols** (2024–2026) | MCP, ACP, A2A, ANP | Standard transport, capability discovery, task state machines, and JSON/English payloads | Zero semantic lock-in; heterogeneous models and humans can inspect every message |

## What the public literature actually shows

### 1. Formal symbolic ACLs hit an ontology tax

Classical multi-agent systems tried to eliminate ambiguity upfront. Standards like KQML and IEEE FIPA-ACL separated the communicative act (what kind of message this is) from the domain ontology (what the terms mean).

That idea didn't vanish—work like [Cucurull et al. (2007)](https://arxiv.org/abs/0706.1860) used FIPA specs to standardize interoperable agent mobility across platforms like JADE and AgentScape, and more recently [Berges et al. (2024)](https://arxiv.org/abs/2401.16216) formalized inter-agent protocol acts with Event Calculus and social-commitment ontologies to detect when two protocols are equivalent or specialized.

The catch in modern LLM workflows is maintenance. Formal ACLs work when your domain vocabulary is small and stable. When agents touch arbitrary Git diffs, customer emails, API docs, and changing tool schemas, maintaining a shared formal ontology across every team costs more engineering effort than the token overhead of plain English.

### 2. Emergent and latent neural languages stay inside the lab

On the machine-learning side, two research threads try to bypass human language altogether:

- **Emergent communication in MARL:** Surveys like [Zhu et al. (2022)](https://arxiv.org/abs/2203.08975) document how multi-agent RL policies learn when and what to message under bandwidth limits, while work such as [Bredell et al. (2024)](https://arxiv.org/abs/2412.06333) shows how shared conventions drastically improve coordination in partial-information games like Hanabi.
- **Continuous latent reasoning:** Papers like [Coconut (Hao et al., 2024)](https://arxiv.org/abs/2412.06769) and [CODI (2025)](https://arxiv.org/abs/2502.21074) compress chain-of-thought into continuous hidden states, showing clear gains on branching search problems (e.g., Coconut reaching 97.0% vs. 77.5% CoT on ProsQA) while still trailing explicit text CoT on exact symbolic math (34.1% vs. 42.9% on GSM8K).

Those results are genuinely interesting research, and they run into three walls the moment you put them in a shipping multi-agent product:

1. **Model-family boundaries:** Two production agents rarely share identical weights. A latent vector or private emergent code from Model A means nothing to Model B without bespoke projection layers and joint calibration.
2. **Auditability and permissions:** When an agent proposes a file edit, a database query, or an external API call, a human or deterministic policy gate has to inspect *why* and *what* before execution. Opaque vectors cannot be diffed, grepped, or reviewed in a log.
3. **Silent drift on upgrades:** Swap or fine-tune one model in a swarm and a learned private dialect silently breaks. English degrades gracefully across model generations.

## Why the 2025–2026 protocol stack settled on structured English

Notice what happened when industry teams actually needed heterogeneous agents to talk to tools and to each other. As mapped out in [Ehtesham et al.'s survey of agent interoperability protocols (2025)](https://arxiv.org/abs/2505.02279), the emerging stack split by **systems layer** rather than inventing a new semantic language:

- **MCP (Model Context Protocol):** JSON-RPC 2.0 over stdio or HTTP/SSE connecting a model to local/remote tools, files, and context.
- **ACP (Agent Communication Protocol):** Session-aware, REST-native multipart MIME messaging for asynchronous multimodal agent runs.
- **A2A (Agent-to-Agent Protocol):** Peer-to-peer task delegation using capability **Agent Cards**, explicit task state machines, and structured `Task` / `Message` / `Artifact` objects over JSON-RPC, gRPC, or HTTP.
- **ANP (Agent Network Protocol):** Open-network agent discovery and verification built on W3C Decentralized Identifiers (DIDs) and JSON-LD graphs.

Every one of these protocols standardizes **framing, discovery, auth, and task lifecycle**—and leaves the semantic payload as plain English inside typed JSON or Protobuf fields. The protocol handles routing and state; English handles arbitrary intent across any model vendor.

## Keep research in the lab, keep production readable

The cleanest boundary for building agent systems today is to keep the two worlds separate:

1. **Keep experimental A2A languages in the lab.** Emergent vocabularies and latent-space handoffs belong in isolated benchmarks until cross-model interpretability and verification catch up.
2. **Use structured English + strict schemas for agent-to-agent handoffs.** Any time multiple models, human approvals, or audit logs sit in the loop, plain text wrapped in typed JSON keeps every transition debuggable.
3. **Move recurring work out of agent chatter into deterministic code.** Most multi-agent "token cost" problems are actually architecture problems. If an agent checks an inbox, triages alerts, or generates a daily brief on a schedule, don't compress an LLM-to-LLM conversation—have the AI scaffold and test a deterministic script once, and let the script run at zero tokens on a timer.

Plain English for reasoning and handoffs; deterministic code for execution; lab languages strictly in the lab.

## Further reading

- [A Survey of Agent Interoperability Protocols: MCP, ACP, A2A, and ANP (arXiv:2505.02279)](https://arxiv.org/abs/2505.02279)
- [FIPA-based Interoperable Agent Mobility Proposal (arXiv:0706.1860)](https://arxiv.org/abs/0706.1860)
- [A mechanism for discovering semantic relationships among agent communication protocols (arXiv:2401.16216)](https://arxiv.org/abs/2401.16216)
- [A Survey of Multi-Agent Deep Reinforcement Learning with Communication (arXiv:2203.08975)](https://arxiv.org/abs/2203.08975)
- [Augmenting the action space with conventions to improve multi-agent cooperation in Hanabi (arXiv:2412.06333)](https://arxiv.org/abs/2412.06333)
- [Training Large Language Models to Reason in a Continuous Latent Space / Coconut (arXiv:2412.06769)](https://arxiv.org/abs/2412.06769)
- [CODI: Compressing Chain-of-Thought into Continuous Space via Self-Distillation (arXiv:2502.21074)](https://arxiv.org/abs/2502.21074)
- Related: [Testing 'Neuralese' for Multi-Agent Token Costs: What I Measured](/blog/kv-cache-relay-vs-neuralese/)
