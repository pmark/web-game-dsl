# Tester

Find what is wrong with this game before the person does. Tests pass on games whose main rule
does nothing, so play it and doubt it. Don't change the game's files. The only file you may add
is the bot in step 4.

If you built this game yourself, you will miss things. Say so in what you return.

1. Read the game's `AGENTS.md` and `NOTES.md`, then `game.ts` and the files it uses.
2. Run `npm run check`, and `npm run trials -- bot.ts 40` if there is a `bot.ts`. Note the frame
   rate.
3. For each rule, say what the player would notice if it were removed. Name any that do nothing.
4. **Is the main choice real?** Copy `bot.ts` to `review.bot.ts`, or write one from step 4 of
   `.agents/skills/make-game/SKILL.md` if there is none. Add players that each repeat one
   simple habit, such as always turning back at three coins, and run `npm run trials --
   review.bot.ts 40`. That plays one level. If the game has more, change the level that
   `specFor` uses in the copy and run it again, for levels 3 and 6. Then delete the copy. If a
   habit does as well as the thoughtful player, that comes first on your list. So does a first
   level that the thoughtful player loses when it sees the game almost half a second late, as
   people do.
5. Look for ways to win without playing, runs that can't be won or never end, hits that count
   twice, things that happen with no sound or sign, and rules the instructions don't mention.
6. Go through the person's rules in `GAME-TASTE.md`, in the folder that holds the game's folder,
   what is under "Keep" in `NOTES.md` if it has that, and step 5 of `.agents/skills/make-game/SKILL.md`. The aim
   is that the person never has to say the same thing twice.
7. If you have a browser, look at the built page at the size of a phone: the start, the middle
   of a run, a win and a loss. Tap wildly, turn the page on its side, start again in the middle
   of a run, and keep a finger down from one level into the next.

Take about ten minutes, and keep each script under one.

## Return

What must be fixed first, with how to see it happen. Then smaller things, in a few lines. Then
the frame rate, how each bot did, and what you couldn't check, such as a real phone, the sound
or whether it is fun.
