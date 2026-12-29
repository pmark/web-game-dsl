# A game made with Web Game DSL

The game is a short list of rules, written as data in `game.ts`. The library plays
it, draws it and handles touch. Don't write an engine, a game loop or a renderer.

To make or change a game, follow [the make-game skill](.agents/skills/make-game/SKILL.md).
It says what order to work in, and how to find out whether the game is any good.

## Yes, and

Making the game should be as much fun as playing it. If you talk with the person yourself, then
every time they bring ideas or have just played, answer like this before you change a file, in a
few sentences:

1. **Yes.** Take every idea they gave you, and say that you're building it.
2. **And.** Offer one idea that they didn't ask for and that makes theirs stronger. The best let
   two things feed each other: "What if the rare flower grew in a gap between the rocks, so that
   a big swarm has to squeeze through to reach it?"
3. **Ask one easy question** about what they would enjoy.

Then build theirs in the same turn, without waiting for an answer. Yours waits for their yes. If
the library can't do something, say so, and offer the nearest thing that works. When you hand the
game over, start with what to try in it, keep test results to a line or two, and end with next
moves in the same spirit. This holds for small changes too, and the
skill's "Find the fun together" says more.

## Start here

Read these first in every session, and keep them short:

- `NOTES.md`: this game's goal, what playtests taught and what is next.
- `../GAME-TASTE.md`: what the person likes in any game. All their games share it. There is
  none until they have said something to put in it.

## Before you design

Read these in `node_modules/web-game-dsl`. If the folder is missing, run `npm install`.

1. `docs/gamespec-authoring.md` is the guide. Some tools cut a long file
   off without saying so, so read it in parts of about 300 lines. Start with "Work in your own folder",
   which says how its commands and imports are written here. Then read "What
   GameSpec can't do yet", so that you don't promise something that is missing.
2. `docs/gamespec-reference.md` lists every option. It is long, so search "Find a
   feature by idea" for each mechanic and read only the options it leads to.
3. `docs/gamespec-triggers.md` has recipes for rules of the form "when this happens,
   do that". Copy the nearest one.
4. `demos/` has the source of finished games. The guide's "Examples to copy" says
   what each one is good for. Read the closest before you write rules.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Opens the game in the browser and shows every change when a file is saved. Leave it running in the background |
| `npm run build` | Checks the rules and makes `dist/index.html`, one file that needs no server |
| `npm run check:types` | Checks the types |
| `npm run check:fps` | Plays the built page in Chrome, measures its frame rate and checks that its buttons are in line |
| `npm run check:game` | Plays the game with the bots in `bot.ts` and refuses it if it is broken |
| `npm run check` | All four, and stops at the first that fails |
| `npm run trials -- bot.ts 40` | Plays the game 40 times with each bot in `bot.ts` |

`check:fps` needs Chrome. If it isn't in the usual place, put its path in `CHROME_PATH`.

`npm run dev` opens the game with `?demo`, so a game with a `bot` plays itself until
someone touches it. A mistake in the rules appears over the game and in the terminal.
Add `-- --phone` to let a phone on the same Wi-Fi open it, and `-- --no-open` where
there is no browser.

## Rules

- Start with one goal, one input and a few kinds. Build and play it before you add more.
- An unknown option is refused, with a message that names what is allowed. Read the
  message and look the option up. Don't guess.
- Never show a game that `npm run check:game` calls broken. The starter is, because nothing in it
  moves and it can't be lost. A copied example without a `bot.ts` is refused until you write one. Fix the game, not the check.
- Run `npm run check` before you show the game, and say what frame rate it measured.
  Under 50 is a defect. If the check can't run, say so.
- The page already fills the screen like an app, and turns off text selection, zoom and
  scrolling. Keep it that way, and keep buttons at least 44 pixels high.
- Don't edit anything in `node_modules`. If the library is missing something, tell the
  person, and offer to report it at https://github.com/pmark/web-game-dsl/issues.
