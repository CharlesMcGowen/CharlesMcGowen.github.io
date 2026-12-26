---
title: "Building a Small Neural Network for Incident Response Without Training It"
description: "What happens when you write alert-triage rules straight into a small neural network instead of training on past breaches, then race it against plain Python and a large cloud model."
summary: "Encoding alert-triage, fading host memory, missing-hop inference, and database-distance scoring directly into a small neural network contained simulated intrusions across 72 noisy network runs and 12 Windows, MITRE Caldera, and Elastic log replays with zero outages, whereas a stateless trained graph model dropped to 4 of 9 replay intrusions when alerts went quiet. Editing 4 final-layer weights switched containment from full host isolation to high-availability mode, and pairing a small learned text reader with the frozen network solved 6 of 7 mock cases offline in under 2 ms."
pubDate: 2026-12-20
tags: ["AI & Systems", "Security", "Python"]
---

<figure class="wsp-fig">
  <img src="/blog/small-neural-network-incident-response/hero_incident_triage.jpg" alt="Editorial illustration of connected teal-and-brass server pavilions linked by glass bridges leading to a shielded vault, with a glowing mint arc illuminating a darkened silent middle building." />
</figure>

Suppose you want a tiny offline program to sort through security alerts, trace how an attacker might cross an office network, and suggest ways to contain the spread without sending logs to an outside service or collecting thousands of past breaches first. Instead of training a neural network on labeled attacks, you can write the triage logic directly into the network's weights.

Does a hand-built network like that actually hold up against a plain Python script or a large cloud model?

The clip below shows the small network walking through a simulated Windows intrusion. It ignores routine scanner noise, switches to a gentler containment mode mid-run, and refuses to load a tampered file. Every test in this post runs offline in a simulator as advisory output only, with zero connection to real computers or firewalls.

<figure class="wsp-fig">
  <video controls autoplay loop muted playsinline poster="/blog/small-neural-network-incident-response/ir_arena_demo_poster.png" style="width:100%;border-radius:10px;">
    <source src="/blog/small-neural-network-incident-response/ir_arena_demo.webm" type="video/webm" />
    <img src="/blog/small-neural-network-incident-response/ir_arena_demo.gif" alt="Walkthrough of a small neural network triaging a simulated Windows intrusion and choosing containment steps" />
  </video>
  <figcaption>A hand-built neural network sorting alerts from a simulated Windows intrusion, ignoring scanner noise, and blocking paths to the core database while leaving production servers running.</figcaption>
</figure>

## Turning basic alert triage into simple rules

Security teams lean on a handful of plain habits. If a web server spawns an unexpected shell and connects inward, investigate right away. If a routine vulnerability scanner sets off one noisy blip on an otherwise quiet machine, leave it alone. One threshold layer inside the network captures that split by filtering out lone spikes while letting paired warnings through.

Logging tools also drop messages during busy attacks. If a compromised web server fires one alert and then goes quiet a moment later, a network with no memory assumes the danger passed. Storing a fading score on each machine keeps earlier compromises visible as new updates arrive.

Sometimes the entire middle step disappears from the logs. Imagine an attacker jumps from a web server through an API server whose logs vanished, then trips an alert on the sign-in server. Follow one step forward from the web server and one step backward from the sign-in server. Both paths meet on the silent API server. One small rule flags any machine sitting directly between two confirmed alerts, filling in the blank hop.

Finally, tracing backward from core databases across open network links scores how close every machine sits to sensitive data. The model picks the compromised machine closest to a database. Once every path is cut, urgency drops back to zero and it returns to watching. That exact same logic ran inside three different network shapes and produced identical decisions at every step.

## What happens when alerts vanish mid-attack

The first benchmark ran 72 simulated break-ins across three office layouts, including two larger networks that the trained comparison model had never seen. Up to nearly half of the alerts vanished at random while scanners scattered fake alarms on clean machines.

A simple alert-threshold rule chased every noisy spike, firing over a hundred unnecessary actions, knocking eighteen production servers offline, and stopping only about a third of the break-ins. A standard trained graph model scored perfectly whenever every log arrived intact, then slipped down near seven in ten once a quarter of alerts vanished because it lacked memory. The hand-built network stayed above eight in ten under the same dropped logs, took zero false actions, and uncovered all three silent middle hops where both baselines caught none.

Next came twelve replays shaped after real public log formats, with zero changes to the network: Windows Security and Sysmon logs, MITRE Caldera reports, and Elastic alerts. Three replays contained zero intrusion at all, just routine antivirus sweeps, software updates, password sprays, and scanner traffic.

<figure class="wsp-fig">
  <img src="/blog/small-neural-network-incident-response/chart_real_logs.png" alt="Replay accuracy and outages across twelve Windows, MITRE Caldera, and Elastic log scenarios" loading="lazy" />
  <figcaption>Results across twelve replays built from public log formats: the hand-built network stopped all nine intrusions, ignored all three false-alarm storms, caught all three silent middle hops, and caused zero outages.</figcaption>
</figure>

Before moving on, guess why the trained graph model dropped from perfect on clean test runs down to only four out of nine intrusions on these replays.

In one Windows replay, the first update shows a hijacked web server and suspicious activity on an API server. Both models block outbound traffic from the API server immediately. On the next update, the web server sends no new warning even though an open route still runs through a jump box toward the identity server. Because the trained model forgets the earlier update, it relaxes back to watching and leaves that path open. The hand-built network keeps the memory and cuts off the web server.

## Flipping the whole playbook by editing four weights

Because each piece of the network handles one clear job, editing **four weights** in the final layer switches between two containment styles with no retraining. Aggressive mode disconnects every compromised machine completely. High-availability mode keeps servers online by blocking lateral traffic or revoking logins instead. On the 72 simulations, that tiny change dropped outages from 23 down to 0 and roughly halved overall service disruption; on the twelve replays, outages dropped from 4 to 0 with more than half of the disruption gone.

That neat trick carries an obvious safety problem. If altering four weights rewrites how a defender reacts, a silent tamper can sabotage the whole policy.

Two checks guard against that. A cryptographic fingerprint over the saved file rejected every single tamper test (a flipped bit, an unauthorized policy change, altered labels, an untrusted signature, and a swapped model name). After the network scores options, a fixed safety check blocks full shutdowns on protected core servers. Across 200 rigged tests trying to force shutdowns on critical machines, the raw output requested shutdown every time and the guardrail blocked every single one.

## Why build a neural network instead of plain Python?

If you already understand the network rules, plain Python is easier to read and patch during a late-night incident than a neural network file. Meanwhile, large cloud models excel at reading messy plain-English notes that rigid parsers miss.

To compare every approach honestly, eight mock scenarios tested five setups side by side: standard Windows logs, reworded admin commands, benign maintenance noise, a missing middle hop on a new network, a quiet multi-path foothold, a fake "ignore your rules" instruction hidden inside an attacker command, a brand-new cloud-access incident written as plain prose, and credential abuse aimed at a protected server.

<figure class="wsp-fig">
  <img src="/blog/small-neural-network-incident-response/chart_mock_cases.png" alt="Containment accuracy and response speed across plain Python, hand-built network, hybrid model, trained-from-scratch model, and a large cloud model" loading="lazy" />
  <figcaption>On seven mock intrusions plus one false-alarm run, plain Python and the standalone hand-built network tied (five of seven), the hybrid reader jumped to six of seven in under two milliseconds, and the large cloud model got seven of seven in roughly half a minute per case.</figcaption>
</figure>

Behind a rigid log parser, the standalone hand-built network tied plain Python at five out of seven intrusions while running slightly slower. When fixed rules already parse your logs cleanly, plain Python is the simpler tool.

The setup that actually pulled ahead was a **small hybrid model** combining a tiny learned text reader with the frozen hand-built network. Training a standard model from scratch on those same few labeled examples stopped zero of seven intrusions. Pairing the tiny reader with the hand-built network lifted it to six of seven: it understood reworded admin commands that fooled plain Python, ignored the fake override note hidden inside the attacker command, and answered offline in under two milliseconds.

The large cloud model stopped all seven intrusions, ignored the hidden prompt trick, and was the only option able to read the unfamiliar cloud-access story written in plain English. It needed nearly half a minute per case on average, making it more than fifteen thousand times slower than the hybrid model, and it disrupted nearly three times as much service because it isolated extra machines unnecessarily.

## What still breaks

When nearly half of all alerts disappear during a short intrusion, blind gaps drop the hand-built network's containment rate below three-fifths. No rule can invent events that never arrived.

When two identical middle servers sit in parallel between the same entry point and target vault, both the hand-built network and the cloud model flag both candidates until later logs narrow it down.

And the small local reader still struggles on unfamiliar prose styles. On the brand-new cloud-access story, it missed the real attack path and blocked traffic from an unrelated laptop.

<style>
  .wsp-fig {
    margin: 1.4rem 0;
    background: var(--bg-card);
    border: 1px solid var(--border);
    border-radius: var(--radius);
    padding: .75rem;
  }
  .wsp-fig img,
  .wsp-fig video {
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
