---
title: "Tools Born Out of Annoyance: Raw-Socket Smugglers, Fake-Recruiter Phishing Filters, and Visualizers"
description: "Short case studies on Erika, raw socket/ssl scripts, and browser visualizers, and who wrote what."
pubDate: 2026-12-10
tags: ["Python Tooling", "AI-Assisted Builds", "Offensive Security"]
---

Most of my tools exist because something annoyed me enough to build it. Three short case studies.

## Raw-socket and `ssl` scripts

HTTP request smuggling is a framing problem, so high-level HTTP libraries are the wrong tool: they "fix" the
exact malformed requests you want to send. Writing against `socket` and `ssl` directly lets me control every
byte. This is **hand-written Python**, and it's the part of my work I'm most comfortable defending line by line.

## Erika: a fake-recruiter phishing monitor

Fake-recruiter outreach is a steady source of phishing aimed at people in security and tech. **Erika** is a Python
monitor built to help spot that pattern instead of relying on gut feel each time a suspicious message arrives.
It's a small, focused tool, and that is the point.

## Visualizers

For things that are easier to *see* than to read in a terminal, such as scan timing in the **Nmap Timing
Visualizer**, I build browser visualizers. These are **AI-assisted builds**: the agents assemble the frontend, and I define
the problem, check that the data shown is right, and test it.

## The pattern

Security tooling that has to be exactly right stays hand-written Python. Interface and wrapper layers are where I
let AI agents do the heavy lifting, with me directing and testing. More on that split in
[Knowing Python Before AI](/CharlesMcGowenBlog/blog/python-before-ai/).
