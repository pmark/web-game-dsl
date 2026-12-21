# Ghost Lure: record of the three-loop reuse pass

## What changed in the spec

Each yard is a separate GameSpec simulation. Yard one has ghosts, the wisp and one salt circle.
Yard two adds a second set of ghosts, and its wisp speed and ghost movement follow the chosen upgrade.
Quick Feet raises the wisp speed. Decoy Lantern adds a lantern kind and a first movement rule that
sends ghosts within six units of it toward it. The second salt circle appears in yard two only when unlocked.

One rule was added beyond the brief. Touching a salt circle now ends the run, the same way touching a ghost does.
Without it, 20 of the 400 grid points held still win yard one, because a wisp parked inside a circle catches every ghost
that reaches it. With it, none win. This rule is spec data, but it is not in the brief's list of rules.

## Game-specific code

- `game.ts`, the spec builder: 148 lines, including the numbers and spawn schedules.
- `run.ts`, the phase flow, the page-session unlock and the choice: 88 lines.
- `main.ts`, drawing snapshots with interpolation and reading pointer input: 153 lines.
- `routes.ts`, the four named routes as data: 69 lines. `route.ts` expands them to inputs: 39 lines.
- `index.html` and `build.mjs`: 38 and 25 lines.
- `ghost-lure.test.ts`: 260 lines, covering the four bars and the flow.

## What belongs in the shared scaffold

Both this game and Core Salvage needed a page-side phase machine. The page creates a fresh simulation for each yard
or encounter, keeps phase and upgrade outside the spec, and holds a boolean unlock for the page session.
Core Salvage's version is a set of pure functions over a run record (91 lines). This version is a class (88 lines).
The shape is the same, but neither copy is shared. A small shared helper for this pattern would belong in the scaffold.

The scaffold could not express the choice or the unlock in the spec. There is no input-driven transition,
and movement rules cannot depend on a counter or a state. Upgrades therefore live in the yard specs the page builds.
Input-driven transitions and state-gated movement would belong in the scaffold only if a third game also needs them.

## Lesson applied

Two earlier lessons from Core Salvage and Courier shaped the work. From Core Salvage: run each phase in a fresh
simulation and keep the reserve in the page. From Courier: keep one shared runtime and replay identical inputs
when tuning. I used both. Each yard is a fresh simulation, and routes were tuned by replaying fixed waypoints through
the same runtime.

## Timing

- Start: 11:53:18.
- First playable build (the page compiles and renders): 12:05. Browser smoke check: 12:11.
- Spec-only tuning edit: lantern lifetime 40 changed to 60 at 12:10:18. All 14 bar tests passed at 12:10:21.
  Named route outcomes and ticks did not change, so the edit was reverted to 40 at 12:10:34 and the suite was rerun green at 12:11.

## Results

Yard one: 0 of 400 held points won. The named yard-one route won at tick 96.

| Route | Loadout | Outcome | Tick |
| --- | --- | --- | --- |
| Yard one route | no upgrade, one circle | won | 96 |
| Quick Feet route | Quick Feet, one circle | won | 120 |
| Quick Feet route | Decoy Lantern, one circle | lost | 32 |
| Decoy Lantern route | Decoy Lantern, one circle | won | 120 |
| Decoy Lantern route | Quick Feet, one circle | lost | 41 |
| Second circle route | Quick Feet, two circles | won | 120 |
| Second circle route | Quick Feet, one circle | lost | 31 |

## Bars

Bar 1 passes: no held point wins yard one, and standing still loses.
Bar 2 passes: each upgrade's route wins with its upgrade and loses with the other.
Bar 3 passes: the second circle route wins with the circle and loses without it, with the same deadline.
Bar 4 passes: every named route replays to identical snapshots, and the controller replays to the same tick.

The second-circle loss without the circle happens at tick 31, and the Quick Feet loss under Decoy Lantern at tick 32.
Both are real losses before the deadline, not losses at the final tick.
