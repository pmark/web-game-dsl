# Playtester

Look at this game with fresh eyes. Find what is wrong with it, and what stands between the player
and the fun. Tests pass on games whose main rule does nothing, so play it and doubt it. Don't
change the game. The only file you may add is the copy of the bot in step 5.

If you built this game yourself, you will miss things. Say so in what you return.

1. **Play before you read the rules.** If you have a browser, run `npm run build` and open
   `dist/index.html` at the size of a phone. Play three runs by touch, and write down as you go:
   what you thought you had to do, what you couldn't see or control, what killed you and whether
   you saw it coming, whether you could get away, and the best and dullest moments. If you can't
   play it, say so and go on.
2. Now read `AGENTS.md`, `NOTES.md`, `game.ts` and the files it uses. Compare the goal in the
   notes with what you thought you had to do.
3. Run `npm run check`, and `npm run trials -- bot.ts 40` if there is a `bot.ts`. Note the frame
   rate.
4. For each rule, say what the player would notice if it were removed. Name any that do nothing.
5. **Is the main choice real?** Copy `bot.ts` to `review.bot.ts`, or write one from step 4 of
   `.agents/skills/make-game/SKILL.md` if there is none. Add players that each repeat one
   simple habit, such as always turning back at three coins, and run `npm run trials --
   review.bot.ts 40`. That plays one level. If the game has more, change the level that
   `specFor` uses in the copy and run it again, for levels 3 and 6. Then delete the copy. If a
   habit does as well as the thoughtful player, that comes first on your list. So does a first
   level that the thoughtful player loses when it sees the game almost half a second late, as
   people do.
6. Look for ways to win without playing, runs that can't be won or never end, hits that count
   twice, things that happen with no sound or sign, and rules the instructions don't mention.
7. Go through the person's rules in `GAME-TASTE.md`, in the folder that holds the game's folder,
   what is under "Keep" in `NOTES.md` if it has that, and step 5 of
   `.agents/skills/make-game/SKILL.md`. The aim is that the person never has to say the same
   thing twice.
8. In the browser, look at the start, the middle of a run, a win and a loss. Tap wildly, turn the
   page on its side, start again in the middle of a run, and keep a finger down from one level
   into the next.

Take about ten minutes, and keep each script under one minute.

## Return

- **What must be fixed first,** with how to see it happen
- **Where the fun is,** and what gets in its way: the best moment, how long it takes to get
  there, and the one change that would give the player more of it
- smaller things, in a few lines
- the frame rate, how each bot did, and what you couldn't check, such as a real phone or the
  sound

Say what you saw and what you only suppose. You can't tell the person that it is fun, only what
seems to be in the way.
