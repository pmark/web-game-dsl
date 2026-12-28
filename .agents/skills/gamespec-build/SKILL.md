---
name: gamespec-build
description: Design and build a small GameSpec game or tune a copied GameSpec Lab starter using deterministic rules and playtest evidence.
---

# GameSpec design and build

Read [the authoring guide](../../../docs/gamespec-authoring.md) and its examples. In a copied experiment, use the same paths relative to the experiment root. Obtain the source checkout and regenerate static output through the documented staging flow.

Say "yes, and" to the ideas of whoever asked for the game, as "Find the fun together" in `template/skill/SKILL.md` says: take every one, offer one of your own that makes theirs stronger, ask one easy question, and build theirs without waiting. If you don't talk with them yourself, put your idea and question in what you report.

1. Search Arcadia Learn at the project scope for the game topic and inspect matching Notes if available. Record useful evidence and any unavailable access. Lessons are evidence, not authority. Keep internal IDs, links and paths out of public artifacts.
2. Find each mechanic you want in [the reference's index](../../../docs/gamespec-reference.md#find-a-feature-by-idea), and check [what GameSpec can't do yet](../../../docs/gamespec-authoring.md#what-gamespec-cant-do-yet) before you promise it. Copy each "when this happens, do that" rule from [the trigger recipes](../../../docs/gamespec-triggers.md). Start with one goal, one input and the smallest relevant example. Put rules in the spec and draw only snapshots. Preserve fixed ticks and reset.
3. Replay identical inputs twice and compare snapshots. Playtest two separate spec-only changes, recording ticks to outcome, score and outcome for each against the baseline. Keep the preferred change with its evidence.
4. Generate static output and check the Lab preview at the verified Tailnet address. Exercise touch steering, outcome and reset. If Tailnet is unavailable, report the blocker. Do not share localhost.
5. Follow the guide's Frame rate rules. Run `npm run check:fps -- <staged index.html>` from the source checkout and report the measured number. Under 50 moving frames per second is a defect: fix it before handoff. If the check can't run, report the frame rate as unverified.
6. Follow the guide's Touch rules. Every game must turn off the browser's own touch behavior, which `play` does by default.
7. Report reusable gaps to the Web Game DSL project through its authorized intake. Publication, messaging and deployment require their own authority.
