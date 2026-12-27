# Web Game Crew

A small crew for games made with [Web Game DSL](../README.md). Your coding agent becomes the
lead. It gives a game to one agent that designs and builds it, and to a fresh one that playtests
it. When a game has grown, an investigator looks at what a change would touch first. The library
works without the crew, for people and for agents. The crew needs the library.

## Add it to a game

Ask your coding agent, in the game's folder:

> Add the game crew: run `node ../web-game-dsl/crew/bin/add.mjs .` and then follow the
> game-crew skill.

That works for a new game and for one you already have, if `npm run new` made it and it has the
make-game skill. The path is that of your clone of this repository. The crew isn't on npm.

It adds `.agents/skills/game-crew/`, a pointer to it in `.claude/skills/` for Claude Code, and a
few lines at the end of the game's `AGENTS.md`. Run it again to update the crew, which
replaces any changes you made to those. To take the crew out, delete them.

## Which agents can use it

| Agent | Finds the skill | Starts other agents |
| --- | --- | --- |
| Claude Code | `.claude/skills` | Tried with an earlier crew, which had other roles |
| Codex | `.agents/skills` | Tried twice in `codex exec`, with all three briefs. On the web, only when you ask |
| Antigravity | `.agents/skills` | From its documentation, not tried |
| Others | If they read `AGENTS.md` | If they can't, one agent does the jobs in turn |

## Why it works this way

We made one small game twice from the same sentence: once with one agent and a fresh tester, and
once with a researcher, designer, planner, builder and tester. Two judges who weren't told which
was which preferred the first, though they were only 65% and 70% sure and liked the crew's main
choice as much or more. The person it was made for found the crew's game much worse, in design,
play and everything else. So here one maker does both the design and the building. It was one
game, so it proves little.

The fresh tester found the worst faults in both. But it missed that nobody could shake off a wasp,
which the person noticed at once. So the playtester now plays before it reads the rules, and the
person still decides what is fun.

**Tried so far:** one new game made by a lead, a maker and a playtester in Codex, from "Make me a
game with bees." Then a queen bee to rescue was added to it, with an investigator too. In the
second, each agent waited for the one before. But the playtester's findings never reached the
maker, because the lead used a message that doesn't wake an agent that has finished. The lead is
now told what to use, which hasn't been tried. In both, nobody could open a browser: allow your
agent one, or play the game yourself. **Not tried yet:** whether a game comes out better with an
investigator than without.
