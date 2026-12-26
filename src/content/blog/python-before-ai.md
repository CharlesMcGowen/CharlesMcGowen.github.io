---
title: "Why Low-Level Python Still Matters When Reviewing AI Code"
description: "Writing raw-socket scripts makes it much faster to spot subtle bugs in LLM-generated code."
summary: "Writing raw Python socket and ssl tools by hand makes reviewing AI-generated code faster and catches subtle defects that pass casual inspection. Common failure modes in generated networking and security code include hallucinated standard-library parameters, silently disabled TLS certificate checks, normalized HTTP CRLF or framing headers, and missing socket timeouts."
pubDate: 2026-12-10
tags: ["Python", "AI & Systems"]
---

<figure class="wsp-fig">
  <img src="/blog/python-before-ai/hero_lowlevel_wire.jpg" alt="Editorial illustration of a brushed-brass magnifying loupe peering through a translucent glass pane of mint blocks directly onto a glowing frayed wire flaw underneath." />
</figure>

I learned Python by building security tools with it: recon automation, web utilities, and HTTP request smuggling
scripts written directly on `socket` and `ssl`, where you assemble every byte on the wire yourself.

Now I let coding agents write a lot of the glue code, UIs, and experiment harnesses. Having written the low-level
versions first makes it much easier to read the output and catch quiet bugs before they ship.

## What low-level experience catches

LLM-generated code looks plausible even when it's subtly wrong. Things that jump out quickly when you've
debugged sockets and protocols by hand:

- **Hallucinated or outdated APIs.** Knowing what `ssl` or `asyncio` exposes makes a made-up parameter obvious right away.
- **Quietly disabled security checks.** Turning off TLS certificate verification to make a snippet pass is a classic agent shortcut.
- **Wrong assumptions about the wire.** In HTTP framing work, details like `\r\n` endings and `Content-Length` vs. `Transfer-Encoding` decide whether a test means anything. High-level libraries and generated code both tend to gloss over them.
- **Missing timeouts and error handling** that only show up when a remote host stalls or drops mid-frame.

## The workflow

1. Define the problem and the invariants that have to hold.
2. Let the agent draft the wrappers, tests, and UI.
3. Read the diff and run verification tests against edge cases.
4. Write protocol framing, auth, or byte-level parsing by hand whenever precision matters.

You can see a mix of those tools and experiments on the [projects](/projects/) page.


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
