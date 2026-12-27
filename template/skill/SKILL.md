---
name: make-game
description: Make or change a game in this folder with Web Game DSL, from the first idea to a game that has been measured, reviewed and played on a phone. Use it for any new game, new rule, power, enemy or level, and when a game feels wrong.
---

# Make a game that is worth playing

`AGENTS.md` says where the guides are, which commands there are and which rules always
hold. This is the order to work in. For a small change to a game that already works, do
steps 3 to 7 for what you changed.

## 1. Choose the smallest version that could be fun

Say it in one sentence: what the player does, what gets in the way, and what they choose
between. Use one goal and one input. If the person was vague, choose for them and say what
you chose.

Find the closest example in the guide's "Examples to copy" and read its `spec.ts` and
`README.md`. Check "What GameSpec can't do yet" before you promise anything.

## 2. Let rules meet

Give things tags, such as `flammable`, and write rules about tags instead of pairs of
kinds. Then a new enemy or power joins the rules that are there. If two powers need a rule
of their own to work together, look for the tag that is missing.

Build and look at the game before you add pictures, sounds or a second enemy.

## 3. Let bots play before you polish

Write `bot.ts` with three players: one that does nothing, one that acts without thinking,
and one that plays as you hope a person will. This one fits the starter:

```ts
import type { GameSnapshot } from 'web-game-dsl/simulation';
import type { Player } from 'web-game-dsl/trials';
import { game } from './game';

export const specFor = (seed: number) => ({ ...game.spec, seed });

const all = (now: GameSnapshot, kind: string) =>
    now.entities.filter((entity) => entity.kind === kind);

export const players = {
    idle: (): Player => () => undefined,
    circler: (): Player => (now) => ({
        x: 12 + 8 * Math.cos(now.tick / 20),
        y: 12 + 8 * Math.sin(now.tick / 20),
    }),
    collector: (): Player => (now) => {
        const [hero] = all(now, 'hero');
        if (!hero) return undefined;
        const far = ({ at }: { at: { x: number; y: number } }) =>
            Math.hypot(at.x - hero.at.x, at.y - hero.at.y);
        return all(now, 'coin').sort((a, b) => far(a) - far(b))[0]?.at;
    },
};
```

Run `npm run trials -- bot.ts 40` and read it like this:

- **The careless player does as well as the thoughtful one:** the choices don't matter yet.
  Change the rules, not the pictures.
- **Any run is `stuck`:** the game can go on for ever. The starter does this for `idle`,
  because it has no way to lose.
- **Doing nothing wins:** the main rule isn't doing its job.
- **Nobody wins:** it may be impossible. Watch a run before you make it easier.

If every run comes out the same, make `specFor` move the starting places a little for each
seed. For a game with `levels`, also use `playLevels`, which the guide describes.
Bots can't tell you that a game is fun. Only the person can.

## 4. Avoid what players complained about before

These came from people playing the example games on phones:

- **Something happens within about two seconds of Start.** Check the first `tick` of each
  spawn and that enemies begin within reach.
- **A gun is quiet until a target is in range.** Constant shooting is irritating. Give the
  emitter `near` or `aim`, and a short, low sound.
- **Thumbs never cover the action.** Leave empty space under the game for them, and let a
  touch work anywhere on the page.
- **One hit costs one life.** Something that keeps touching the player must not take them
  all. But safety that every touch renews makes a crowd a safe place to stand, so check
  that the idle bot still loses in late levels.
- **What a thing does shows.** Exhaust comes out of the back, a hit makes a sound that fits
  what was hit, and a car goes faster downhill.
- **A few colors that belong together** look better than every color of the rainbow.

A tribute to an existing game gets its own title, art, sounds and levels. Name the original
only as what inspired it.

## 5. Check it

Run `npm run check` and keep the number it measures. Then look at the built page at the size
of a phone, if you have a browser: the start, the middle of a run, a win and a loss.

## 6. Get a second pair of eyes

Tests pass on games whose main rule does nothing, so have someone who didn't write the game
look at it. Start a separate agent if you can. If you can't, tell the person that nobody
else has reviewed it, and offer them this to paste into a new session:

> Review the game in this folder. Don't change any files. Read AGENTS.md, game.ts and the
> files it uses. For each rule, say what the player would notice if it were removed, and
> name any that do nothing. Look for ways to win without playing, runs that can't be won or
> never end, hits that count twice, and rules the instructions don't mention. Run the
> trials and the checks yourself. List what must be fixed first, with how to see it happen.

Check each finding yourself, fix the ones that are real, and run step 5 again. One round is
enough unless it found something serious.

## 7. Hand it over to be played

Tell the person, in a few lines:

- where the game is, how to play it and what is new
- the frame rate you measured, and how each bot did
- what you haven't checked, such as a real phone or how it sounds

Ask them to play on their phone and say what felt wrong. Then change one thing at a time,
so that you both know what helped. When they tell you something that would hold for their
next game too, add it to `AGENTS.md` in their own words.
