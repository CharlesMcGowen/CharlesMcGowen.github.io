---
title: "Knowing Python Before AI, and Why I Let Agents Write the Boilerplate Now"
description: "Years of writing raw-socket Python and pentest automation make me a better reviewer of AI-written code."
pubDate: 2026-12-10
tags: ["Python Tooling", "AI-Assisted Builds"]
---

I learned Python the slow way: by writing security tools with it. Over the years that meant custom web platforms,
recon automation pipelines, desktop apps, and HTTP request smuggling tools built directly on the standard-library
`socket` and `ssl` modules, where you assemble every byte of the request yourself.

Today I let AI coding agents write most of the day-to-day code and boilerplate. That is a speed decision, not a
skill gap. What I actually do is **direct the logic, review the output, and debug it**.

## Why the old skills matter more now

Agent-written code looks confident whether or not it is right. Having written the low-level version by hand is
what lets me catch the quiet failures:

- **A hallucinated or misremembered API.** If I know what `ssl` is supposed to expose, a made-up argument stands out immediately.
- **A security check that got "simplified" away.** Certificate verification turned off to make an example run is a classic. I look for it on purpose.
- **Wrong assumptions about the wire.** In raw-socket work, details like line endings and `Content-Length` versus `Transfer-Encoding` decide whether a test means anything. Agents tend to gloss over them.
- **Missing timeouts and error handling** that only show up when the target behaves badly.

## How I work with agents

1. I define the problem and the security properties that must hold.
2. The agent writes the boilerplate, wrappers, and UI.
3. I write or demand **verification tests** before I trust anything, and I read the diff.
4. When something is subtle, such as protocol framing or anything touching authentication, I go back to doing it by hand.

## Where I'm explicit about credit

My Python security tooling is hand-written. Frontends, multi-service wrappers, and larger experiments are assembled
by AI agents under my direction and testing, and I say so on the [projects page](/CharlesMcGowenBlog/projects/). The agents are a
force multiplier, and the part they can't replace is knowing what correct looks like.
