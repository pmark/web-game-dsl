# Web Game Crew

A small crew for games made with [Web Game DSL](../README.md). Your coding agent becomes the
lead, and starts fresh agents that design, build and test the game. The library works without
it, for people and for agents. The crew needs the library.

## Add it to a game

Ask your coding agent, in the game's folder:

> Add the game crew: run `node ../web-game-dsl/crew/bin/add.mjs .` and then follow the
> game-crew skill.

That works for a new game and for one you already have, if `npm run new` made it and it has the
make-game skill. The path is that of your clone of this repository. The crew isn't on npm.

It adds `.agents/skills/game-crew/`, a pointer to it in `.claude/skills/` for Claude Code, and a
few lines at the end of the game's `AGENTS.md`. Run it again to update the crew, which
replaces any changes you made to its briefs. To take it out, delete those.

## Which agents can use it

| Agent | Finds the skill | Starts other agents |
| --- | --- | --- |
| Claude Code | `.claude/skills` | Tried with an earlier, larger version of these briefs |
| Codex | `.agents/skills` | From its documentation, not tried. On the web, only when you ask |
| Antigravity | `.agents/skills` | From its documentation, not tried |
| Others | If they read `AGENTS.md` | If they can't, one agent does the jobs in turn |

## Why it is this small

We made one game twice from the same sentence: once with one agent and a fresh tester, and once
with a researcher, designer, planner, builder and tester. Two judges who didn't know which was
which both preferred the first, with 65 and 70% confidence. They scored the crew's main choice
as high or higher, and its controls, tension and looks lower. The crew also used more agents and
more tokens. It is one game, so it proves little,
and this smaller crew hasn't made one yet. The first person to play the crew's
game found it far too hard: a wasp that no one could shake off, which neither the bots nor the
tester had caught.

What helped both times was the fresh tester. So a described game gets one builder and a tester,
and the designer, who now also researches and plans, joins when the idea is open or the game has
levels.
