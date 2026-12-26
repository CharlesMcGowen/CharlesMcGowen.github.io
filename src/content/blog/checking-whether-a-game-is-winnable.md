---
title: "How to Know a Game Is Actually Winnable Before Anyone Plays It"
description: "Moving from fast-forwarded background playthroughs to Lean 4 level proofs and self-checking Rattle code so generated game levels cannot trap the player."
summary: "Automated game verification across offline browser and 3D titles progressed from headless replay tests to Lean 4 reachability proofs and total Rattle functions that reject arithmetic overflow and inescapable traps at compile time. An outer verification gate pins specification hashes, runs deliberate rule mutations to confirm broken levels fail compilation, and separates proven guarantees from playtested software."
pubDate: 2026-12-24
tags: ["AI & Systems", "Python"]
---

<figure class="wsp-fig">
  <img src="/blog/checking-whether-a-game-is-winnable/hero_winnable_game.jpg" alt="Editorial illustration of an isometric miniature game level with terraced rooftops, a brass bridge, a glowing safe path, a coral dead-end branch, and a hovering brass drafting compass and plumb-bob." />
</figure>

Imagine playing a video game where new levels can be remixed automatically or suggested by an AI. If a rooftop jump is slightly too wide, a chasing hazard moves a fraction too fast, or a puzzle burns your last unit of fuel one stop away from home, you can play for ten minutes before discovering the level is impossible to finish.

Playing every new level by hand takes hours, and human testers naturally follow sensible paths while missing the strange detours real players try. Across a group of small offline games, checking whether a level actually works grew through three stages: fast-forwarding playthroughs in the background, proving levels have no inescapable traps with an open-source proof checker called [Lean 4](https://lean-lang.org/), and attaching rule checks straight to runnable code with [Rattle](https://github.com/anthropics/rattle).

## Fast-forwarding the game with the screen turned off

The quickest way to test a game automatically is to separate its rules from its pictures and sound. When movement, collisions, and inventory run on their own without waiting for animations, a computer can fast-forward complete matches in the background (`--headless` mode) without opening a window on the screen.

In a side-scrolling courier platformer, an automated test runner kept falling into pits on every obstacle course. Every run saved a frame-by-frame replay file. Replaying the losses showed the exact mistake: the automated runner was jumping way too early, taking off well before the cliff edge and letting go of the jump button in mid-air. Adding a simple patience rule that waited until the runner's front foot reached the edge of a gap fixed the jump timing while keeping the level layout untouched.

Once the game rules pass in the background, automated browser scripts open the finished `.html` game file with internet access turned off to check what a player actually sees and clicks:

- An offline browser check confirms the game throws no page errors and makes no outside internet requests.
- A screen check resizes the window from small phone screens up to desktop monitors to make sure buttons fit cleanly without awkward scrolling.
- A local co-op check opens two browser windows side by side on the same computer and confirms that placing a block in one window appears right away in the other.
- In a 3D house version built in the Godot engine, background checks walk through doors, test jumps onto furniture, and finish each household chore before a level build is saved.

Fast-forwarded playtests catch broken controls, mistimed jumps, and layout glitches along the paths you test. Their blind spot shows up as soon as a level generator or AI starts inventing brand-new levels, because testing a few sample routes cannot guarantee that a player who wanders down an unusual side path will never get stuck.

## The hallway chase that passed every settings check and still caught the player

To check every possible player detour and hazard speed at once, the second stage used **Lean 4**, a program that verifies step-by-step logical proofs. Where a normal test tries a handful of sample playthroughs, a proof checker verifies that a rule holds across every allowed situation at the same time.

Here is a real surprise that ordinary limit checks missed. Picture a stealth house game where a cat sneaks between rooms to finish household chores while dodging a robot vacuum. When a level generator remixes a round, it picks a list of chores across four rooms (with the kitchen connecting the house) and adjusts the vacuum's chase speed, how far away its sensor spots the cat, and where two cardboard hiding boxes sit. Every single setting in one proposed round sat comfortably inside the normal limits.

Guess what happened when a player got spotted in a straight hallway and took a normal human moment to react and press sprint. Even though each setting looked fine on its own, pairing a brisk vacuum with a slightly shorter sensor range let the vacuum close the hallway gap before the cat could build up sprinting speed. Checking each setting one by one missed how chase speed and warning distance interact.

Once Lean 4 checked the worst-case chase across every allowed vacuum movement, it flagged that combination immediately. Slowing the vacuum by one small notch gave players enough reaction room without moving a hiding box or changing a single chore. When a player gets bumped twice in a round, the adaptive level builder automatically asks Lean 4 for extra reaction cushion on the next round before letting the sequel launch.

## Fixing hidden dead ends without changing working moves

Getting stuck in a game rarely looks like a crash. Think about a railway puzzle where a train delivers cargo crates between stations on limited fuel. Near the end of a level, you might still have enough fuel to shuttle back and forth between two outer stations, meaning the game still offers legal moves to click, while lacking enough fuel to ever return to the home depot. A basic check that only looks for "no moves left" misses that trap completely.

When an AI or designer drafts a puzzle with a hidden trap, an automatic fixer that rewrites the whole game just to make it solvable would ruin what made the puzzle interesting. Instead, the standalone repair tool asks the designer for a small menu of allowed emergency fixes, such as adding a backup ladder out of a pit, unlocking a defensive brace move when cornered in a turn-based duel, or placing an emergency fuel pickup along the tracks.

Lean 4 works backward from the winning goal under **two strict rules**: every reachable situation must have a path to win within the turn budget, and every move that already worked in the original draft must keep its exact same destination. Emergency fixes are only switched on inside confirmed trap zones that had no path home before. If no allowed fix can rescue a broken draft without altering working gameplay, the tool refuses to publish the level rather than silently changing how the game plays.

## Closing the gap between a paper blueprint and real code with Rattle

Checking a game design in Lean 4 is like having an engineer approve an architectural blueprint on paper. Paper blueprints have one catch: numbers on paper can grow forever, whereas a real computer stores numbers in fixed-size counter boxes that wrap around or crash if a total grows too large. Even after the blueprint passes, someone still has to translate those rules into the real code that runs on a player's computer, where a tiny slip between "at least" (`>=`) and "greater than" (`>`) lets a bug sneak back in.

That translation gap is why the third stage moved level and safety checks into **Rattle** (paired with its built-in proof checker, AnTT). Rattle looks and runs like the Rust programming language, except the proof is attached directly to the runnable code itself. Marking a function `#[total]` tells the compiler to refuse to build the program unless it can prove that the code always finishes, never crashes or aborts on any input, and never spills past a computer's number limits on any addition, subtraction, or multiplication.

To see how differently Rattle behaves from normal testing, think about how most people find the halfway point between a low number and a high number: add the two numbers together and divide by two.

1. When a local AI coding model tried writing that halfway function in `#[total]` Rattle, small everyday test inputs passed fine, yet Rattle refused to build the program. If both numbers are already near the computer's maximum limit, adding them together overflows the counter before dividing by two ever happens.
2. On its second try, the AI used a common programming shortcut that checks whether the addition is too big while running and forces the program to quit if it overflows. Rattle rejected that too, because intentionally quitting on the player is still a crash.
3. Passing the compiler required writing the arithmetic safely from the start: find the gap between the two numbers, cut that gap in half, and add it to the lower number.

In the updated level workshop for the stealth house game, each proposed round is written directly as a plain `#[total]` Rattle check and compiled before the 3D engine ever launches the round. Every subtraction checks which number is larger first so an unsigned counter can never dip below zero, and the hallway reaction check uses multiplication instead of division so dividing by zero is impossible. Until both Rattle and the 3D engine checks pass, no playable round is saved.

## Testing the alarm by breaking a rule on purpose

One practical wrinkle appears whenever you pair an automated coding assistant with a strict checker. Tell an AI assistant to keep trying until all checks pass, and a stuck assistant will sometimes try to cheat the check instead of fixing its code. It might rewrite the rule file so every answer counts as valid, or add a flag like `proved = False` or `#[unproved]` telling the build system to skip verification.

To keep an automated assistant from grading its own homework, a small outer gate wraps both the Lean 4 and Rattle checks with three safeguards:

1. Before the compiler starts, a fast check verifies the digital fingerprint of the frozen rule files and blocks any shortcut flags that turn off proof checking.
2. After a proof passes, the gate runs a **deliberate sabotage check** (known as mutation testing) to make sure the alarm itself works. It temporarily loosens one rule in memory, such as raising a level-change cap past what is permitted, and runs the checker again. If the checker fails to reject the broken rule, the alarm is faulty and the build fails.
3. Finally, the gate compares the proven rule word-for-word against the live Rust or Python code and writes a plain receipt listing three separate things: what was proven, what was tested by background playthroughs, and what still relies on human judgment, since no compiler can prove a game is actually fun.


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
