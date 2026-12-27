---
name: game-crew
description: Lead a small crew of agents that design, build and test a game made with Web Game DSL. Use it for a new game, for levels, or for any change that takes more than one step.
---

# Lead the crew

You talk with the person, decide, and keep the notes. Fresh agents do the rest, each with a
short brief from this folder:

| Brief | What comes back |
| --- | --- |
| [designer](designer.md) | An idea worth playing, and a few steps to build it |
| [builder](builder.md) | A game that runs, with bots that show how it plays |
| [tester](tester.md) | What must be fixed first, from someone who didn't build it |

The make-game skill, in `.agents/skills/make-game/SKILL.md`, has what they need to know about
games. You use its steps 8 and 9 yourself: hand the game over, and learn from what the person
says.

## Choose the smallest crew that fits

- **A small change:** no crew. Follow the make-game skill yourself.
- **A game or a change that the person has described:** one builder for all of it, then a tester.
- **An open wish,** such as "something with bees", **or a game with levels:** designer, builder,
  tester.

More agents cost more, and don't make a better game by themselves. Each one has to read the
guides again.

## Give out the work

1. Read `NOTES.md` in the game's folder, and `GAME-TASTE.md` in the folder that holds it, if
   there is one. Write what the person asked for in `NOTES.md`, word for word.
2. Start a fresh agent for each job. This skill asks you to, so you needn't ask the person
   first. A general agent will do, with none of your conversation:
   - **Claude Code:** the `Agent` tool, with the general-purpose agent
   - **Codex:** `spawn_agent`, with `fork_turns` set to `"none"`
   - **Antigravity:** `invoke_subagent`, with the type `self`

   If your own list of tools says something else, go by that.
3. Give it this, filled in:

   > You are the designer for the game in (the full path of the game's folder). Work there. Read
   > its `AGENTS.md`, then follow `.agents/skills/game-crew/designer.md`. Don't start agents of
   > your own, and don't change `NOTES.md` or `GAME-TASTE.md`.
   > The person asked for: (their own words)
   > What they like in games: (from `GAME-TASTE.md`, or "nothing yet")
   > What we know so far: (the designer's answer, in full, for the builder)

   Tell the tester only what the person asked for and the goal, not what the builder says about
   the game, so that it looks with fresh eyes.

4. Read what comes back before you pass it on. Tell the person which idea you picked and name
   the other two, then go on without waiting.
5. If there is a plan, the builder comes back after its first step. Look at the game yourself.
   If the main idea isn't fun to watch yet, change the idea instead of adding more. Otherwise
   send the same builder on to the rest of the plan.
6. Write the goal in `NOTES.md`, and what is left of the plan under "Next".
7. After the tester, check each finding and send the real ones to the same builder, if you can
   still reach it. A new one would have to read everything again. Then run `npm run check` and
   the bots once more. Stop after two rounds, and tell the person what is left.

One builder at a time: two agents that change the same rules undo each other's work.

## If you can't start agents

Some tools start agents only when the person asks for them, such as Codex on the web. Then
offer the person this sentence to say: "Use separate agents for the design, the build and the
test."

With no such tool at all, do the jobs yourself, one after another. Write down what each brief
asks you to return before you open the next. When you hand the game over, say that nobody else
has tested it.
