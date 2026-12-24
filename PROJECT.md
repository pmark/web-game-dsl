---
arcadia: v1
type: project
slug: web-game-dsl
name: Web Game DSL
status: active
goal: Web Game DSL
updated: 2026-12-21
---

# Web Game DSL

## Mission

**North Star.** A small set of rules, written as data, that combine in ways
nobody scripted, so that a fun, smooth roguelite or casual game for phones and
the web is mostly a short spec, and each new power, enemy or item is a few
lines.

We are getting closer when:

- a new game needs few or no engine changes;
- more of each game is spec and less is handwritten code;
- players find combinations that no rule names;
- every game measures 50 or more frames per second before handoff
  (`npm run check:fps`);
- the operator enjoys playing it. A game that is fun outranks a longer feature
  list.

To choose between two pieces of work, apply these in order:

1. **Play first.** Pick the one that makes a playable game better soonest.
2. **Combine over add.** Pick the piece that interacts with what exists (tags,
   statuses, triggers) over one that stands alone.
3. **General over special.** When a game cannot express something, add the
   smallest general piece. When two games handwrite the same code, share it.
4. **Smooth on a phone.** Nothing ships that drops the measured frame rate.
5. **Stay small.** Remove what no game uses.

Not now: generated terrain and worlds (on the horizon, after the five-room
roguelite), other renderers or engines, and becoming a general-purpose game
engine.

The North Star names results, not an architecture. Whether an entity
component system is the means to them is an open question it neither requires
nor rules out.

The operator approved this North Star on 2026-12-24. It is direction for
choosing work. It grants no authority and is not a Plan or an Action.

## Current work

No Arcadia Plan is active here, so this file names no `active_plan` or
`current_action`. That is a normal state, not a blocker. Work the operator
asked for directly goes ahead under
`docs/agent-guidance/operator-directed-work.md`, with every approval gate
unchanged. Never invent a Plan or an Action to get started.

Arcadia started this file once. It is now this Project's own: nothing
regenerates it.
