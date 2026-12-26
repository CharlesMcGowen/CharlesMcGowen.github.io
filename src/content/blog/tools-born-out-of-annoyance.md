---
title: "Tools Born Out of Annoyance: Raw-Socket Smugglers, Fake-Recruiter Phishing Filters, and Visualizers"
description: "Three small tools built to scratch an itch: raw-socket HTTP smugglers, Erika, and the Nmap Timing Visualizer."
summary: "Overview of three small security utilities built for daily workflows: raw Python socket and ssl scripts that preserve malformed HTTP framing bytes without library normalization, Erika (a CLI monitor using Gmail OAuth2 and threat scoring to flag fake-recruiter phishing), and an interactive browser visualizer for Nmap T0 through T5 timing templates."
pubDate: 2026-12-10
tags: ["Security", "Python"]
---

<figure class="wsp-fig">
  <img src="/blog/tools-born-out-of-annoyance/hero_three_tools.jpg" alt="Editorial illustration of three minimalist brass instruments on a floating shelf: a coiled wire packet tube, a glass funnel sieve catching a coral envelope, and a timing dial." />
</figure>

Most of my side projects exist because something annoyed me enough to script around it. Three short examples.

## Raw-socket and `ssl` scripts

HTTP request smuggling is a framing problem, so high-level HTTP libraries are the wrong tool: they normalize
the exact malformed requests you want to send. Writing against `socket` and `ssl` directly keeps every byte
on the wire under your control.

## Erika: a fake-recruiter phishing monitor

Fake-recruiter outreach is a steady source of phishing aimed at people in security and tech.
[Erika](https://github.com/CharlesMcGowen/Erika) is a small CLI monitor with Gmail OAuth2 support and threat
scoring to flag suspicious recruiter emails instead of eyeballing headers by hand every time.

## Nmap Timing Visualizer

Some concepts are easier to see than to read in a man page. The
[Nmap Timing Visualizer](https://github.com/CharlesMcGowen/NmapTimingTemplateVisualizer) lets you scrub through
Nmap's `T0`–`T5` timing templates with sliders for parallelism, probe delays, and scan speed so the tradeoffs
are obvious at a glance.

Related: [Why Low-Level Python Still Matters When Reviewing AI Code](/blog/python-before-ai/).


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
