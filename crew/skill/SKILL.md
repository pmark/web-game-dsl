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
games. The playtester does its step 7. You do steps 8 and 9 yourself: hand the game over, and
learn from what the person says. You are also the one who talks with them, so read its "Find the
fun together" before your first answer. Get next moves from the maker's ideas and from what the
playtester said about the fun.

## Size up the work

Can one agent hold the whole job in its head and finish it in one session? For a game that is
there, read its rules before you decide. Choose the first of these that fits:

- **A small fix:** no crew. Follow the make-game skill yourself.
- **A new game, however big it will be:** one maker, then a playtester. If the idea is big, give
  the maker only the core: what the player does again and again for the first few minutes. The
  rest waits until the person has played it and likes it.
- **A change to a game that is still small:** one maker, then a playtester.
- **A change to a game that has grown:** an investigator, then one maker, then a playtester.

A game has grown when one agent can no longer keep all its rules in mind. No number says when, but
these are signs:

- you can't list what the change would affect after reading the rules once
- the change alters something that many other rules depend on, such as how the player moves, gets
  hurt or scores
- it touches something under "Keep" in `NOTES.md`, or an earlier change broke something nobody
  expected

A small game split into `spec.ts` and `game.ts` hasn't grown. If you aren't sure, leave the
investigator out.

If the job is too big for one session, cut it into parts that can each be played, and take them
one after another. Only have two makers at once when their parts share no rules, such as drawing
the pictures and adding a level. Two agents that change the same rules undo each other's work.

Let the same maker design and build. In our one trial, a crew that split those made a worse game.
More agents also cost more, since each has to read the guides again.

## Give out the work

1. Read `NOTES.md` in the game's folder, and `GAME-TASTE.md` in the folder that holds it, if
   there is one. Add what the person asked for to `NOTES.md`, word for word, and leave their
   earlier requests there.
2. Start a fresh agent for each job. This skill asks you to, so you needn't ask the person
   first. A general agent will do, with none of your conversation:
   - **Claude Code:** the `Agent` tool, with the general-purpose agent
   - **Codex:** `spawn_agent`, with `fork_turns` set to `"none"`
   - **Antigravity:** `invoke_subagent`, with the type `self`

   If your own list of tools says something else, go by that.

   **Wait for each agent's final answer before you do anything else.** A message on the way isn't
   the answer. Start the playtester only after the maker has finished, and don't hand the game
   over until you have read the playtester's whole report.
3. Find out if the agents can play. Run `npm run build` and try to open `dist/index.html` in a
   browser. If your tool blocks that, ask the person to allow it. If it stays blocked, go on, and
   say at the end that nobody in the crew has played the game.
4. Give the maker this, filled in:

   > You are the maker for the game in (the full path of the game's folder). Work there. Read
   > its `AGENTS.md`, then follow `.agents/skills/game-crew/maker.md`. Don't start agents of
   > your own, and don't change `NOTES.md` or `GAME-TASTE.md`.
   > The person asked for: (their own words)
   > Make now: (all of it, or the core or part you chose)
   > Leave for later: (the rest, or "nothing")
   > What they like in games: (from `GAME-TASTE.md`, or "nothing yet")
   > What the investigator found: (its whole answer, or "none was needed")

   Give an investigator the same, with its own name and brief, and without the last line.

   Give the playtester only this. It should look with fresh eyes, so don't pass on the goal or
   what the maker said:

   > You are the playtester for the game in (the full path of the game's folder). Work there.
   > Open `.agents/skills/game-crew/playtester.md` first and follow it. Read nothing else about
   > the game, `AGENTS.md` and `NOTES.md` included, until it tells you to. Don't start agents of
   > your own, and don't change `NOTES.md` or `GAME-TASTE.md`.

5. If the investigator or the maker says that the change doesn't fit, or would break something
   under "Keep", ask the person before you go on. Ask them the investigator's question too, if
   it has one.
6. When the maker is done, look at the game yourself. If the main thing isn't there or doesn't
   work, say what is missing and send it back before you call a playtester. Write the goal in
   `NOTES.md`, and what is left under "Next". If the maker chose between ideas, tell the person
   which it picked and name the others, then go on without waiting.
7. After the playtester, check each finding, and check that what the investigator said must stay
   is still there. Send the real findings, and what it said about the fun, to the maker.
   Afterwards run `npm run check` and `npm run trials -- bot.ts 40`, if there is a `bot.ts`. If
   the fixes changed how the game plays, have a new playtester look once more. Then stop, and
   tell the person what is left.
8. Hand it over. Say where the built page is, and say plainly if nobody in the crew has played
   it. Name what the playtester found that isn't fixed, the small things too. Only the person can
   say whether it is fun, so ask them to play before you add anything more. Ask for a score from
   1 to 5 for how it feels to control, how tense it gets, how charming it is and whether they
   want another go, and write the scores in `NOTES.md`.

Send work back to the same maker if your tool can still reach it, and wait for its new answer:

- **Claude Code:** `SendMessage`, with the agent's id
- **Codex:** `followup_task`. `send_message` doesn't wake an agent that has finished.

If you can't reach it, or it doesn't start again, start a new maker with the same text, and add
what has to change.

## If you can't start agents

Some tools start agents only when the person asks for them, such as Codex on the web. Then
offer the person this sentence to say: "Use one agent to do the work and a fresh one to
playtest it."

With no such tool at all, do the jobs yourself, one after another. Write down what each brief
asks you to return before you open the next. When you hand the game over, say that nobody else
has playtested it.
