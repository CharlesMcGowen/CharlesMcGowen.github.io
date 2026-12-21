---
title: "Building a Small Neural Network for Incident Response Without Training It"
description: "Putting incident-response triage and attack-path tracing straight into a small neural network, and testing whether it beats plain Python or a frontier LLM."
pubDate: 2026-12-20
tags: ["AI & Systems", "Security", "Python"]
---

Say you want a small model to triage security alerts, trace an attacker across a network, and suggest containment without sending logs to an external LLM or gathering thousands of past breaches first. With weight-space synthesis, you put the triage logic directly into a neural network instead of training it on data.

Does a network built that way hold up against a plain Python script or a frontier LLM?

The clip below shows the hand-built network working through a Windows Event Log intrusion in a simulator. It ignores scanner noise, switches containment modes mid-run, and rejects a tampered file before loading it. Everything in these tests is offline and advisory only, with no connection to real hosts or firewalls.

<figure>
  <video controls autoplay loop muted playsinline poster="/blog/small-neural-network-incident-response/ir_arena_demo_poster.png" style="width:100%;border-radius:10px;">
    <source src="/blog/small-neural-network-incident-response/ir_arena_demo.webm" type="video/webm" />
    <img src="/blog/small-neural-network-incident-response/ir_arena_demo.gif" alt="Walkthrough of a small neural network triaging a Windows Event Log intrusion and choosing safe containment actions" />
  </video>
  <figcaption>A small hand-built neural network triaging a Windows Event Log intrusion, ignoring scanner noise, and cutting off paths to the core database without taking production servers offline.</figcaption>
</figure>

## Turning basic triage into math

If a web server spawns a shell and opens an internal connection, you want to see it. If a vulnerability scanner sets off a single loud alert on a clean machine, you want to leave that machine alone.

A small neural network can capture that distinction in one threshold layer. Isolated single-sensor spikes get dropped to zero. Corroborated alerts pass through.

Logging pipelines also drop events. Say a compromised web server fires once at the first update (tick 0), then sends nothing on tick 1. If the model only checks the current tick, that foothold disappears. Storing a decaying memory score on each machine keeps earlier compromises visible while new alerts arrive.

Sometimes an entire middle step goes missing. Picture an attacker who breaks into a web server, pivots through an API server whose logs were dropped, and triggers a Kerberos alert on an identity server. Trace one hop forward from the web server and one hop backward from the identity server. Both arrows land on the silent API server. One gate flags any machine sitting directly between two confirmed compromises, filling in the missing hop.

The last piece picks what to contain. Tracing backward from core databases across open network links gives each machine a distance score to sensitive data. The network picks the compromised machine closest to a database. Once every path to the databases is cut, urgency drops to zero and it goes back to monitoring.

That same logic fits three different architectures: a graph convnet, a transformer, and a streaming recurrent network. In testing, all three made the exact same containment decision on every tick.

## What happens when logs disappear mid-attack

The first benchmark ran 72 simulated break-ins across three office networks, including two larger layouts the trained baseline had never seen. Up to 45% of alerts vanished at random while scanners set off false alarms on clean machines.

A static alert threshold reacted to every noisy spike. It ran 132 false-positive actions, took 18 production servers offline, and stopped 34.7% of intrusions. A standard graph neural network trained on the first network did fine with complete logs (100%), then dropped to 70.8% once 25% of alerts disappeared because it had no memory of earlier ticks. The hand-built network held 83.3% at 25% alert loss, ran 0 false-positive actions, and recovered all 3 silent middle hops where both baselines scored 0%.

Next came 12 replays built from real public log formats, with no changes to the network: Windows Sysmon and Security Event Logs (JSON and XML), MITRE Caldera operation reports, and Elastic Common Schema alerts. Three of those 12 replays had no breach at all, just routine antivirus scans, Windows Update traffic, password sprays, and vulnerability scanners.

| Responder | Intrusions Stopped | False-Alarm Storms Ignored | Silent Middle Hops Caught | Production Outages |
|---|---:|---:|---:|---:|
| Hand-Built Network | 9 of 9 (100%) | 3 of 3 (100%) | 3 of 3 (100%) | 0 |
| Trained Graph Model | 4 of 9 (44%) | 3 of 3 (100%) | 0 of 3 (0%) | 0 |
| Alert Threshold Rule | 2 of 9 (22%) | 0 of 3 (0%) | 0 of 3 (0%) | 2 |

![Replay accuracy and collateral damage across 12 Windows EVTX, MITRE Caldera, and Elastic log scenarios](/blog/small-neural-network-incident-response/chart_real_logs.png)

Before scrolling past the chart, take a quick guess at why the trained model dropped from 100% to 44% here.

In the Windows webshell replay, tick 0 shows a compromised web server and lateral PowerShell activity on an API server. Both models block outbound traffic from the API server right away. On tick 1, the web server sends no new alert, even though it still has an open route through a jumpbox toward Active Directory. The stateless trained model forgets tick 0, switches to monitoring for three straight ticks, and leaves that route open. The hand-built network keeps the memory from tick 0 and quarantines the web server on tick 1.

## Four numbers flip the playbook

Because each piece of the network has one job, changing **4 numbers** in the final decision layer swaps between two containment modes with no retraining. Aggressive mode isolates every compromised machine immediately. High-availability mode keeps production servers online by blocking outbound lateral traffic or revoking credentials instead. Across the 72 simulated break-ins, that edit dropped production outages from 23 to 0 and cut average service disruption by 49%. On the 12 real-log replays, production outages fell from 4 to 0 and disruption dropped by 56%.

That property creates a clear risk. If editing 4 numbers reshapes how a defender behaves, a single silent tamper can undo the policy.

Two checks guard the model. A cryptographic hash over the model bytes rejects a single flipped bit before loading; it caught all 5 tamper tests (a single-bit edit, an unauthorized policy change, spoofed metadata, an untrusted signature, and a wrong model ID). After the model produces scores, a deterministic safety shield blocks full host isolation on protected infrastructure such as Active Directory domain controllers and core databases. Across 200 deliberate corruption tests trying to force isolation on protected servers, the raw output tried all 200 times and the shield blocked all 200.

## Why write a neural network instead of Python?

If you already know the graph rules, plain Python is easier to read and patch during a 2 a.m. incident than a neural network. Meanwhile, a frontier LLM can read messy text logs that regex parsers miss.

To see where each approach breaks, 8 mock incidents tested all five setups side by side:

- Standard Windows Event Logs
- Reworded Windows admin commands used for lateral movement
- Benign scanner and patch noise with no intrusion
- A missing middle hop on an unseen network
- A quiet multi-path foothold
- A prompt-injection note buried inside an attacker command line
- A new OAuth and Terraform state abuse incident written as plain prose
- Credential abuse targeting a protected domain controller

| Approach | Intrusions Stopped | Caught Reworded Tools | Handled Novel Prose | Resisted Prompt Injection | Typical Speed |
|---|---:|:---:|:---:|:---:|---:|
| Plain Python Playbook | 5 of 7 (71%) | No | No | Yes | 0.3 ms |
| Hand-Built Network Only | 5 of 7 (71%) | No | No | Yes | 1.6 ms |
| Hybrid Warm-Start Model | 6 of 7 (86%) | Yes | No | Yes | 1.8 ms |
| Trained From Scratch | 0 of 7 (0%) | No | No | No | 0.7 ms |
| Frontier LLM (One-Shot) | 7 of 7 (100%) | Yes | Yes | Yes | 27.5 s |

![Containment rate and response latency across plain Python, hand-built network, hybrid warm-start, trained-from-scratch model, and a frontier LLM](/blog/small-neural-network-incident-response/chart_mock_cases.png)

With a rigid log parser in front of it, the standalone hand-built network tied plain Python at 5 of 7 intrusions and ran slightly slower (1.6 ms vs. 0.3 ms). If fixed parsing rules already cover your alerts, plain Python is the better choice.

The useful setup is the **hybrid warm-start model**. It connects a small learned log reader to the frozen hand-built network. Training a standard graph network from scratch on the same small set of labeled log examples stopped 0 of 7 intrusions. Pairing that same log reader with the hand-built network jumped containment to 6 of 7 (86%). It caught the reworded admin commands that broke plain Python, ignored the fake system-override text hidden in the attacker command line, and ran offline in 1.8 ms.

The frontier LLM stopped 7 of 7 intrusions, ignored the prompt injection, and was the only setup that understood the OAuth and Terraform prose. It took 27.5 seconds per case on average, more than 15,000x slower than the hybrid model. It also caused 2.7 times the service disruption because it isolated non-critical hosts more aggressively and blocked both parallel intermediate servers on the unseen network.

## What still breaks

When 45% of alerts disappear on a short intrusion, consecutive blind ticks drop containment from 100% to 58.3%. No graph rule can invent events that never arrived on either side of a break.

On parallel paths where two intermediate servers sit between the same compromised gateway and target vault, both the hand-built bridge detector and the frontier LLM include both candidates until more logs narrow it down.

The small local log reader also fails on unfamiliar incident prose. On the OAuth and Terraform case, the hybrid model missed the real attack path and blocked outbound traffic from an unrelated laptop.
