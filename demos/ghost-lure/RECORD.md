# Ghost Lure: record of the three-loop reuse pass

Since this was written, the pictures changed and not the rules: the wisp is now a child with a lantern (`kid`), and the salt circles are ghost traps (`trap`).

## What went wrong in the first build, and the repair

The first build passed all of its tests while its central rule did nothing. A yard was won by surviving to the clock,
so the caught counter never affected the outcome, and touching salt killed the wisp so ghosts could not be led through a circle.
The routes had been found by random search: up to 16 erratic waypoints that win with one loadout and lose with another.
Nothing in the tests asked whether luring was needed.

This pass makes catching the win condition. The test that now catches that failure is "a yard with no ghosts is lost at the clock, not won".
It removes every ghost and requires a loss with zero catches. Next to it, a test requires each winning route to end with at least the needed catches.

## What changed in the spec

- Yard one and yard two are won when caught reaches two. Touching a ghost loses. Reaching the clock loses. The screen shows caught/needed.
- Salt no longer hurts the wisp. A ghost touching salt is caught, and the circle is removed with it, so each circle serves one catch.
  Standing on a circle can win at most one catch, so no held point wins yard one (0 of 400).
- Yard one has two circles and three ghosts. Yard two has two circles, three ghosts and a lantern for the Decoy choice.
  The unlock adds a third circle on the middle diagonal. Yard two lasts 96 ticks, the same as yard one.
- Layout reasoning, not search. The upper circle sits where the lantern pulls the top ghost across it. The lower circle catches the ghost
  that follows the wisp to the far side of it. A third ghost drops in from the top left. Quick Feet outruns it on the way under it.
  The slower wisp is caught. The spawn tick and position of that ghost were chosen by scanning the spec, then the routes were checked.

## Routes and results

Each route has at most five waypoints, each with a one-line reason in `routes.ts`. Every row below uses 200 replays with every waypoint
moved by up to 0.5 units and up to 2 ticks (fixed seed). Intended loadouts need 80% or more, others 20% or less. Same clock for both.

| Route | Loadout | Nominal outcome | Tick | Jittered win rate |
| --- | --- | --- | --- | --- |
| Yard one | none, two circles | won | 46 | 100.0% |
| Quick Feet | Quick Feet | won | 21 | 98.5% |
| Quick Feet | Decoy Lantern | lost | 6 | 0.0% |
| Decoy Lantern | Decoy Lantern | won | 18 | 99.0% |
| Decoy Lantern | Quick Feet | lost | 29 | 0.0% |
| Unlock dash | Quick Feet, extra circle | won | 14 | 100.0% |
| Unlock dash | Quick Feet, no extra circle | lost | 29 | 0.0% |

Both upgrade routes lose to the other loadout by a touch before the clock. Yard two can be won without the unlock.
The two unlock loadouts differ only in the extra circle. The unlock dash is a single waypoint, the same one the Decoy route uses.
Without the lantern or the extra circle, the top ghost chases the wisp and touches it.

## Game-specific code

- `game.ts`, spec builder with numbers and spawns: 153 lines.
- `run.ts`, phase flow and the page-session unlock: 88 lines, unchanged from the first pass.
- `main.ts`, drawing, input and text: 173 lines.
- `routes.ts` and `route.ts`, named routes and the seeded jitter helpers: 35 and 85 lines.
- `ghost-lure.test.ts`, 305 lines. `index.html` and `build.mjs`: 38 and 25 lines.

## What belongs in the shared scaffold

The scaffold could express this repair entirely in spec data: counter-based outcomes, a contact that removes both sides,
and a seek rule that lists the lantern before the wisp. No engine change was needed.
Both games need a page-side phase machine that builds a fresh simulation per yard or encounter and keeps a boolean unlock.
The two copies have the same shape but are not shared, so a small helper would belong in the scaffold.
Seeded waypoint jitter and a win-rate helper (`route.ts`) were needed here for the first time. Core Salvage has not needed them yet,
so they stay in this game until it does.

## Lesson applied

From Core Salvage: run each phase in a fresh simulation and keep the reserve in the page. From the earlier courier game: replay fixed inputs when tuning.
This pass added one of its own: a green suite proves nothing if no test would fail when the central rule is removed.
Each rule now has a test that removes it.

## Timing

First pass (as recorded then):
- Start 11:53:18. First playable 12:05. Browser smoke check 12:11.
- Spec-only tuning edit (lantern lifetime 40 to 60): 12:10:18 to 12:10:21.

This pass:
- Start 12:13:14. Rules and layout reached all seven table rows green about 12:19. Page built and tests, types and lint green 12:21.
- Spec-only tuning edit (lantern lifetime 40 to 60), edit to all 21 tests passing: 12:23:04 to 12:23:08, four seconds. The edit was reverted.
- Headless Chrome proof at 390 by 844 with touch: 22 of 22 checks passed with no console errors.

## Known limits

Yard one needs steering, but yard two is short and can be won with one held destination. Over the same 400-point grid:

| Yard two loadout | Held points that win | Mean winning tick |
| --- | --- | --- |
| Quick Feet | 7 (1.8%) | 18 |
| Decoy Lantern | 40 (10.0%) | 19 |
| Quick Feet, extra circle | 95 (23.8%) | 15 |
| Decoy Lantern, extra circle | 63 (15.8%) | 12 |

So the choice and the unlock change which routes work, but a win takes under two seconds and the unlock mostly makes the yard easier.
Tests and scripted play do not show whether the choice is interesting to a person. A longer yard two is the next tuning step.
