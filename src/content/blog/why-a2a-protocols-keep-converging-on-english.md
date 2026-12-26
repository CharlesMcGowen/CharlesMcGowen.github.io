---
title: "Agent-to-Agent Languages: Why Production Systems Still Speak Structured English"
description: "From 1990s formal rulebooks and research neural codes to modern protocols like MCP and A2A, why real multi-agent software keeps returning to plain English inside simple envelopes."
summary: "Reviewing three generations of multi-agent communication shows why modern interoperability standards (MCP, ACP, A2A, and ANP) standardize transport, discovery, permissions, and task state while keeping message payloads in plain English. Classic formal ontologies like KQML and FIPA-ACL become expensive to maintain across shifting tools, and learned continuous vector codes break across mixed model families, model upgrades, and human approval audits."
pubDate: 2026-12-15
tags: ["AI & Systems"]
---

<figure class="wsp-fig">
  <img src="/blog/why-a2a-protocols-keep-converging-on-english/hero_shared_protocol.jpg" alt="Editorial illustration of a cream sphere, brass triangular prism, and slate hexagon passing clean cream envelopes along a glowing mint ring over faint tangled beams." />
</figure>

In [my earlier test on cache handoffs](/blog/kv-cache-relay-vs-neuralese/), the punchline was simple: sharing a reading cache between two calls to the same model is bookmarking, not inventing a secret language.

That left a bigger puzzle. Thirty years of agent research, from rigid logic specifications to learned neural signals, still has not displaced plain English wrapped in simple JSON envelopes.

Whenever two models talk, English looks wasteful. They spend extra tokens writing sentences, parsing structured fields, and repeating instructions where a tighter wire format ought to win. Yet the moment a system connects mixed models, tool approvals, and human reviewers, it settles right back into **plain English inside predictable fields**.

Looking back across three waves of research explains why.

<figure class="wsp-fig">
  <img src="/blog/why-a2a-protocols-keep-converging-on-english/art_three_waves.jpg" alt="Editorial illustration of three epochs side by side: a massive locked brass rulebook binder on the left, tangled glowing coral wires in the center, and neat cream postcards sliding along a clean mint rail on the right." loading="lazy" />
  <figcaption>Three generations of agent messaging: rigid formal rulebooks that grew too expensive to maintain (left), learned neural codes locked to identical models (center), and plain English inside simple structured envelopes (right).</figcaption>
</figure>

## Why rigid formal rulebooks fell behind

Early agent designs tried to remove ambiguity before any conversation began. Classic standards such as KQML and IEEE FIPA-ACL separated *what kind of message* was being sent (asking, informing, proposing) from a shared dictionary of domain meanings.

Researchers still build on those ideas. For example, [Cucurull et al. (2007)](https://arxiv.org/abs/0706.1860) applied them to mobile agents, and [Berges et al. (2024)](https://arxiv.org/abs/2401.16216) used formal logic to check whether two protocols match.

In everyday language-model workflows, keeping that dictionary current costs too much. Rigid vocabularies work well when every term stays frozen. Once agents read arbitrary code changes, emails, API guides, and shifting tool layouts, maintaining a formal shared dictionary takes far more engineering effort than paying for a few extra English words.

## Why learned neural languages stay in benchmarks

Two newer research tracks try to skip human words entirely. In reinforcement learning, [Zhu et al. (2022)](https://arxiv.org/abs/2203.08975) reviewed how cooperating agents learn compact signals under tight bandwidth, and [Bredell et al. (2024)](https://arxiv.org/abs/2412.06333) explored shared conventions in card games like Hanabi. Meanwhile, latent reasoning papers such as [Coconut (Hao et al., 2024)](https://arxiv.org/abs/2412.06769) and [CODI (2025)](https://arxiv.org/abs/2502.21074) fold step-by-step thinking into hidden internal vectors. *Coconut* improved branching graph-search tasks while still trailing written steps on exact arithmetic.

Putting those learned signals inside real software immediately hits three snags.

First, shipping agents rarely run identical model weights, so an internal vector from one model makes zero sense to another without custom translation layers. Second, humans and safety checks need to read proposed file edits, database queries, and web requests before approving them; nobody can inspect an opaque list of numbers by eye. Third, upgrading or fine-tuning a single model quietly breaks a private learned dialect. Plain English survives upgrades.

## What modern protocols actually standardize

As mapped in [Ehtesham et al.'s 2025 protocol survey](https://arxiv.org/abs/2505.02279), today's leading standards focus on plumbing and lifecycle instead of inventing a new language.

MCP connects models to tools and files. ACP handles asynchronous multimodal tasks over standard web requests. A2A lets peer agents discover each other's abilities and hand off structured tasks, messages, and outputs. ANP addresses open-network discovery and identity across separate organizations.

All four standardize **delivery, discovery, permissions, and task status**. Inside the message fields, they leave the actual content in plain English.

## Where I draw the line in practice

Experimental neural languages belong inside isolated lab benchmarks until someone figures out how to read and translate them safely across different model families. For real workflows involving mixed models, human approvals, or audit logs, plain English inside strict fields stays the practical default.

And whenever token costs climb on a repetitive routine like summarizing an inbox or checking a morning brief, shrinking agent chatter misses the easier fix: write one small deterministic script and let it run on a timer for zero tokens.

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
  .wsp-fig figcaption {
    margin-top: .65rem;
    font-size: .88rem;
    line-height: 1.45;
    color: var(--muted);
  }
</style>
