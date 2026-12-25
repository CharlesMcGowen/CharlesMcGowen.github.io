---
title: "Agent-to-Agent Languages: Why Production Systems Still Speak Structured English"
description: "From FIPA-ACL and emergent communication papers to MCP, ACP, A2A, and ANP — why production multi-agent systems keep separating lab languages from plain English and deterministic code."
pubDate: 2026-12-15
tags: ["AI & Systems"]
---

<figure class="wsp-fig">
  <img src="/blog/why-a2a-protocols-keep-converging-on-english/hero_shared_protocol.jpg" alt="Editorial illustration of a cream sphere, brass triangular prism, and slate hexagon passing clean cream envelopes along a glowing mint ring over faint tangled beams." />
</figure>

In [my post on KV-cache handoffs vs. "neuralese"](/blog/kv-cache-relay-vs-neuralese/), the punchline was short: sharing a KV cache between two calls to the same model is prefix caching, not a new language.

That left me wondering why 30 years of agent communication research, from formal logic specs to learned neural codes, still has not killed plain English and JSON in real software.

Every time I wire two agents together, English looks wasteful. Two models burn tokens writing prose, parsing JSON, and restating instructions when a tighter wire format should win. Yet the moment a system ships with mixed models, tool permissions, and human reviews, it drops right back into **structured English inside strict schemas**.

The literature explains why.

## Three waves of agent communication

| Wave | Examples | Core idea | Why it stalls or succeeds in production |
| --- | --- | --- | --- |
| Formal symbolic ACLs (1990s–2024) | KQML, IEEE FIPA-ACL | Explicit performatives (`inform`, `request`, `propose`) bound to formal ontologies | Solid formal guarantees, high ontology-alignment maintenance cost |
| Emergent & continuous latent languages (research) | MARL signaling, Coconut, CODI, KV handoffs | Learned discrete codes or continuous hidden-state trajectories | Works in closed same-model benchmarks; breaks across model families and resists audits |
| Modern web/JSON agent protocols (2024–2026) | MCP, ACP, A2A, ANP | Standard transport, capability discovery, task state machines, and JSON/English payloads | No semantic lock-in; mixed models and humans can read every message |

## Why formal symbolic ACLs died under maintenance

Early multi-agent specs tried to strip out ambiguity up front. KQML and IEEE FIPA-ACL split the message type (the communicative act) from the domain vocabulary (the ontology).

That work never stopped completely. [Cucurull et al. (2007)](https://arxiv.org/abs/0706.1860) used FIPA specs for agent mobility across JADE and AgentScape. More recently, [Berges et al. (2024)](https://arxiv.org/abs/2401.16216) modeled inter-agent protocol acts with Event Calculus and social-commitment ontologies to check protocol equivalence.

In LLM workflows, the ontology bill eats you alive. Formal specs hold up when your domain terms sit still. Once agents read arbitrary Git diffs, emails, API docs, and shifting tool schemas, keeping a shared formal ontology updated costs far more than extra English tokens.

## Why emergent and latent languages stay in benchmarks

Two ML threads try to drop human language completely. In multi-agent RL, [Zhu et al. (2022)](https://arxiv.org/abs/2203.08975) surveyed how policies learn when to message under tight bandwidth, and [Bredell et al. (2024)](https://arxiv.org/abs/2412.06333) showed shared conventions help partial-information games like Hanabi. On the latent reasoning side, [Coconut (Hao et al., 2024)](https://arxiv.org/abs/2412.06769) and [CODI (2025)](https://arxiv.org/abs/2502.21074) fold chain-of-thought into continuous hidden states. Coconut hit 97.0% vs. 77.5% CoT on ProsQA graph search, though it trailed text CoT on GSM8K math (34.1% vs. 42.9%).

Then you try putting one in a real product and hit three walls immediately.

Two shipping agents rarely share identical weights, so a latent vector from Model A is garbage to Model B without custom projection layers. A human or policy gate has to inspect file edits, SQL queries, and API calls before they run; you cannot diff or grep an opaque vector. And swapping or fine-tuning one model silently breaks a learned private dialect. English survives model upgrades.

## What MCP, ACP, A2A, and ANP actually standardized

As mapped in [Ehtesham et al.'s 2025 protocol survey](https://arxiv.org/abs/2505.02279), newer standards split by transport and lifecycle instead of inventing a new semantic language.

MCP (Model Context Protocol) runs JSON-RPC 2.0 over stdio or HTTP/SSE to wire models to tools and files. ACP (Agent Communication Protocol) uses REST and multipart MIME for async multimodal runs. A2A (Agent-to-Agent Protocol) delegates peer tasks through Agent Cards and typed `Task`, `Message`, and `Artifact` objects over JSON-RPC, gRPC, or HTTP. ANP (Agent Network Protocol) handles open-network discovery with W3C Decentralized Identifiers and JSON-LD.

All four standardize **framing, discovery, auth, and task state**. Inside the typed fields, they leave the payload as plain English.

## Where I draw the line

I keep experimental agent languages strictly inside isolated benchmarks until cross-model interpretability exists. For real agent handoffs involving multiple models, approvals, or audit logs, I stick to plain English wrapped in typed JSON.

And when a token bill looks bad on a recurring task like checking an inbox or generating a daily brief, I stop trying to compress agent chatter. I write and test a deterministic script once, then let it run on a timer for 0 tokens.

## Further reading

- [A Survey of Agent Interoperability Protocols: MCP, ACP, A2A, and ANP (arXiv:2505.02279)](https://arxiv.org/abs/2505.02279)
- [FIPA-based Interoperable Agent Mobility Proposal (arXiv:0706.1860)](https://arxiv.org/abs/0706.1860)
- [A mechanism for discovering semantic relationships among agent communication protocols (arXiv:2401.16216)](https://arxiv.org/abs/2401.16216)
- [A Survey of Multi-Agent Deep Reinforcement Learning with Communication (arXiv:2203.08975)](https://arxiv.org/abs/2203.08975)
- [Augmenting the action space with conventions to improve multi-agent cooperation in Hanabi (arXiv:2412.06333)](https://arxiv.org/abs/2412.06333)
- [Training Large Language Models to Reason in a Continuous Latent Space / Coconut (arXiv:2412.06769)](https://arxiv.org/abs/2412.06769)
- [CODI: Compressing Chain-of-Thought into Continuous Space via Self-Distillation (arXiv:2502.21074)](https://arxiv.org/abs/2502.21074)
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
</style>
