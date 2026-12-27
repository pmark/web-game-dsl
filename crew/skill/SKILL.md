---
name: game-crew
description: Lead agents that make, investigate and playtest a game made with Web Game DSL. Use it for a new game, and for any change to a game that is more than a small fix.
---

# Lead the crew

You talk with the person, size up the work, and keep the notes. Fresh agents do the rest, each
with a short brief from this folder:

| Brief | What comes back |
| --- | --- |
| [maker](maker.md) | A game or a change, designed and built by one agent |
| [playtester](playtester.md) | What is wrong and what gets in the way of the fun, from fresh eyes |
| [investigator](investigator.md) | What a change to a grown game touches, and what must stay |

The make-game skill, in `.agents/skills/make-game/SKILL.md`, has what they need to know about
games. You use its steps 8 and 9 yourself: hand the game over, and learn from what the person
says.

## Size up the work

Can one agent hold the whole job in its head and finish it in one session? Choose the first of
these that fits:

- **A small fix:** no crew. Follow the make-game skill yourself.
- **A new game, however big it will be:** one maker, then a playtester. If the idea is big, give
  the maker only the core: what the player does again and again for the first few minutes. The
  rest waits until the person has played it and likes it.
- **A change to a game that is still small:** one maker, then a playtester.
- **A change to a game that has grown:** an investigator, then one maker, then a playtester.

A game has grown when you can't say from memory what a change would affect. Signs of it are rules
spread over several files, a change that touches three or more tags or counters that other rules
use, or a change to something under "Keep" in `NOTES.md`.

If the change is too big for one session, cut it into parts that can each be played, and take
them one after another. Only split work between two makers at once when their parts share no
rules, such as a picture set and a level. Two agents that change the same rules undo each other's
work.

Never give the design to one agent and the building to another. In our trial that made a worse
game, because nobody shaped the whole. More agents also cost more, since each has to read the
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

   > You are the maker for the game in (the full path of the game's folder). Work there. Read
   > its `AGENTS.md`, then follow `.agents/skills/game-crew/maker.md`. Don't start agents of
   > your own, and don't change `NOTES.md` or `GAME-TASTE.md`.
   > The person asked for: (their own words)
   > What they like in games: (from `GAME-TASTE.md`, or "nothing yet")
   > What we know so far: (what the investigator found, in full, or "nothing yet")

   For the playtester, leave the last two lines out and add the goal in one sentence. It
   shouldn't hear what the maker says about the game, so that it looks with fresh eyes.

4. Read what comes back before you pass it on, and look at the game yourself. If it isn't fun to
   watch yet, say what is missing and send the same maker back before you call a playtester.
5. Tell the person which idea was picked and name the other two, then go on without waiting.
   Write the goal in `NOTES.md`, and what is left under "Next".
6. After the playtester, check each finding. Send the real ones, and what it said about the fun,
   to the same maker if you can still reach it. A new one would have to read everything again.
   Then run `npm run check` and the bots once more. Stop after two rounds, and tell the person
   what is left.
7. Hand it over. Only the person can say whether it is fun, so ask them to play before you add
   anything more.

## If you can't start agents

Some tools start agents only when the person asks for them, such as Codex on the web. Then
offer the person this sentence to say: "Use one agent to make the game and a fresh one to
playtest it."

With no such tool at all, do the jobs yourself, one after another. Write down what each brief
asks you to return before you open the next. When you hand the game over, say that nobody else
has playtested it.
