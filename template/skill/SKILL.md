---
name: make-game
description: Make or change a game in this folder with Web Game DSL, from the first idea to a game that has been measured, reviewed and played on a phone. Use it for any new game, new rule, power, enemy or level, and when a game feels wrong.
---

# Make a game that is worth playing

`AGENTS.md` says where the guides are, which commands there are and which rules always
hold. This is the order to work in. For a small change to a game that already works, do
steps 4 to 9 for what you changed.

Start by reading `NOTES.md` in the game's folder and `../GAME-TASTE.md`, which is beside
that folder, not beside this file. The rules in `GAME-TASTE.md` are your defaults. What the
person asks for now always comes first. If there is no `GAME-TASTE.md` yet, go on without it.

## Find the fun together

The person should enjoy making the game as much as playing it. Whenever they bring ideas or
have just played, answer before you change a file, in a few short sentences:

1. **Yes.** Take every idea they gave you, say what it does for the player, and say that you're
   building it. If the library can't do one, or it would undo something they like, say so
   plainly and offer the nearest thing that works.
2. **And.** Offer one idea that they didn't ask for, and that makes theirs stronger with rules
   the game already has. The best let two things feed each other. Look it up in the reference
   first, so that you can keep the promise.
3. **Ask one question,** about what they felt or want to happen, that needs no knowledge of the
   library.

Then build theirs in the same turn, without waiting. If there are several, begin with the one
that changes the play most. Your own idea waits for their yes.

When there is something new to play, offer two or three next moves and ask one question again.
Say what the player would do, dare or feel, not which options you would set. Make one the
obvious next step, one where two things in the game meet for the first time, and one a surprise.

> **They say:** What if the rain made flowers grow?
> **You say:** Yes, and the bee can't fly in the rain, so you'd sit under a leaf and watch the
> best flowers open just out of reach. I'm building that now. After that, a frog could come out
> in the rain too, so the leaf isn't safe for long, or a beetle could race you to the new
> flowers. When you played, did you ever stay out for one more flower and regret it?

Don't copy that example's ideas, praise everything, or send a list of questions. What they turn
down matters as much as what they pick, so write both in `NOTES.md`.

## 1. Find out what makes this kind of game work

Skip this when the person has described their rules, or wants a small change.

Name two or three games of the kind they asked for. For each, write one line on what the
player keeps deciding and one on what makes it tense. Search the web if you can, because
memory gets rules wrong. Then look up each idea in the reference's "Find a feature by idea",
and read "What GameSpec can't do yet". Stop when you can say which rules the game can't do
without, and which options make them.

## 2. Choose a concept

Skip this when the person already has a clear one. Otherwise look at what they love in
`GAME-TASTE.md`, and think of three that differ in
what the player does, not only in how they look:

- the kind of game played straight, done well
- the same game with one rule turned round, such as enemies you lead instead of shoot
- that kind of game crossed with a mechanic from another kind

For each, say in one sentence what the player does, what gets in the way and what they
choose between. Add its twist, and what happens in the first minute. Pick the one whose
twist changes what the player decides, and whose first minute shows it. Tell the person
which you picked and name the other two, then go on without waiting.

## 3. Start small, and let rules meet

Read the source and `README.md` of the closest example in the guide's "Examples to copy".
Then build the smallest version: one goal, one input and a few kinds. Write what the person
asked for in `NOTES.md`, word for word, and the goal. If the bot will be used in `game.ts`,
put the rules in a `spec.ts` that both import, as the examples do.

Give things tags, such as `flammable`, and write rules about tags instead of pairs of
kinds. Then a new enemy or power joins the rules that are there. If two powers need a rule
of their own to work together, look for the tag that is missing.

Build and look at the game before you add pictures, sounds or a second enemy.

## 4. Let bots play before you polish

If the folder came with a `bot.ts`, keep what it exports, because `game.ts` may use it, and
change its players to fit your rules. Otherwise write one with three players: one that does
nothing, one that acts without thinking, and one that plays as you hope a person will. This
one fits the starter:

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
- **Any run is `stuck`:** the game can go on for ever. The starter does this for `idle`
  and `circler`, because it has no way to lose.
- **Doing nothing wins:** the main rule isn't doing its job.
- **Nobody wins:** it may be impossible. Watch a run before you make it easier.

Then run `npm run check:game`. It plays the last of your `players` as the thoughtful one, again
almost half a second late as people see it, and against simple habits of its own. It refuses a
game that is broken and says why. The guide's "Refuse a broken game" explains each finding.
Add players of your own for habits that it can't know, such as always turning back at three coins.

If every run comes out the same, make `specFor` move the starting places a little for each
seed. For a game with `levels`, make it give later levels for some seeds, so that the bots
play those too.
Bots can't tell you that a game is fun. Only the person can.

**Then decide what a win leads to.** The page already shows how it went and offers to play
again. Once the bots say that the first level is good, add `next` to `game.ts`, which offers
the same level a little harder: one number, chosen because it makes the player's main
decision tighter. Run the trials for the later levels too, and see that each can be won. The
guide's "After a win" shows how. Leave it out if the game is better as one level.

That is only the lightest way to go on. New enemies, drawn or generated levels or a map to
travel are the person's choice, so name the one or two that would suit this game when you
hand it over, and don't build them unasked.

## 5. Avoid what players complained about before

These came from people playing the example games on phones:

- **Something happens within about two seconds of Start.** Check the first `tick` of each
  spawn and that enemies begin within reach.
- **A gun is quiet until a target is in range.** Constant shooting is irritating. Give the
  emitter `near` or `aim`, and a short, low sound.
- **The control fits the game, and thumbs never cover the action.** "Choose the controls" in the
  guide has the rules. In short: a character has the joystick, and one that drifts, falls or can't
  stop has it with a `pilot`. A paddle follows the finger, things are thrown by pulling back,
  places are picked with a tap, and moving and aiming at once takes two joysticks. The page
  picks the joystick from the rules, so leave `steer` out. Keep what matters away from where a
  finger rests. A game with a `pilot` and a `gun` gets space for
  both thumbs under it, if its arena is nearly as wide as it is tall.
- **Danger shows before it comes, in the game itself.** A timer that runs out isn't enough: for
  rain, the sky darkens, first drops fall, and then it pours. Hide the text and the numbers,
  and see if a stranger could still tell what is about to happen.
- **The player can shake off whatever hunts them.** A hunter that is faster and never gives up
  feels unfair, even where bots win. Let it tire, be slower, or lose sight of the player, and
  show when it does.
- **There is a way to start over in the middle of a run,** without losing first. It is
  in the page's Pause menu. For a page of your own, see "Fill the screen" in the guide.
- **Nothing scrolls, and buttons are where the thumbs are.** The page fits the game to the
  phone, and says how to play on its title and Pause menus. Keep `instructions` to two or
  three short sentences, and put nothing else on the page while playing.
- **Say how to play in three pictures.** Many players can't read yet. Once the game has
  `sprites`, give it a `howTo`: what to do, what to get and what to keep away from, each
  with the game's own pictures. "Say how to play in pictures" in the guide shows one.
- **The page is an arcade cabinet, and every button on it is a push button.** Give the game its
  own colors with `cabinet`. Never style a button yourself.
- **One hit costs one life.** Something that keeps touching the player must not take them
  all. But safety that every touch renews makes a crowd a safe place to stand, so check
  that the idle bot still loses in late levels.
- **What a thing does shows.** Exhaust comes out of the back, a hit makes a sound that fits
  what was hit, and a car goes faster downhill.
- **A few colors that belong together** look better than every color of the rainbow.

A tribute to an existing game gets its own title, art, sounds and levels. Name the original
only as what inspired it.

## 6. Check it

Go through the rules in `GAME-TASTE.md` and fix whatever breaks one. The aim is that the
person never has to say the same thing twice.

Run `npm run check`, fix every `FAIL`, look into every `WARN`, and keep the frame rate it
measures. Then look at the built page at the size
of a phone, if you have a browser: the start, the middle of a run, a win and a loss.

## 7. Get a second pair of eyes

Tests pass on games whose main rule does nothing, so have someone who didn't write the game
look at it. This skill asks you to start a fresh agent for that, without your conversation, so
you needn't ask the person first. It is the `Agent` tool in Claude Code, `spawn_agent` with
`fork_turns` set to `"none"` in Codex, and `invoke_subagent` with the type `self` in
Antigravity. If your own list of tools says something else, go by that. Give it the full path
of the game's folder, what the person asked for, and this:

> Review the game in this folder. Don't change its files. Read AGENTS.md, game.ts and the
> files it uses. For each rule, say what the player would notice if it were removed, and
> name any that do nothing. Look for ways to win without playing, runs that can't be won or
> never end, hits that count twice, and rules the instructions don't mention. Copy bot.ts to
> review.bot.ts in the same folder, and add players that each repeat one simple habit, such
> as always turning back at three coins. Run `npm run trials -- review.bot.ts 40`. If the game
> has levels, change the level that specFor uses in the copy and run it again, for levels 3
> and 6. If a habit does as well as the thoughtful bot, the main choice isn't there, and that
> comes first. Delete the copy. Run `npm run check` yourself. List what must be fixed first,
> with how to see it happen.

If you have no such tool, tell the person that nobody else has reviewed it, and offer them that
text to paste into a new session.

Check each finding yourself, fix the ones that are real, and run step 6 again. One round is
enough unless it found something serious.

## 8. Hand it over to be played

Tell the person, in a few lines, and keep the test results to one or two of them:

- where the game is, how to play it and what is new
- the frame rate you measured, and how each bot did
- what you haven't checked, such as a real phone or how it sounds

Ask them to play on their phone, then offer next moves and one question, as in "Find the fun
together". Change one thing at a time, so that you both know what helped.

## 9. Learn from what they said

Do this after every playtest. It should take a few lines.

1. **Write it down.** Put what they said in `NOTES.md`, in their own words, and add what you
   changed once you have. What they liked goes under "Keep", with the numbers behind it, so
   that a later change doesn't undo it. If they gave no reason, write your guess and mark it
   as a guess.
2. **Ask yourself whether it is about this game or about them.** "The bats are too fast" is
   about this game. "I hate it when guns never stop" is about them, so add it to "Heard once"
   in `../GAME-TASTE.md`, with the game's name. What they like counts as much as complaints.
   A mechanic, theme or game they love goes under "Loves" instead. It is something to choose
   from, not something that every game needs.
   If the file isn't there, make it by copying
   `node_modules/web-game-dsl/template/GAME-TASTE.md`, and tell the person where it is.
3. **Promote what repeats.** It becomes a rule when they want the same thing in a second game,
   or when they say always or never. Write it so that it helps with a different kind of game:
   "sounds are short and low", not "lower the gun in Firefly Jar".
4. **Prune.** Merge rules that say the same. When they change their mind, the newest wins and
   the old one goes. Keep to the limits in the file. In "Heard once", the
   oldest goes first.
5. **Look at how you work, when they are happy with the game.** Add its line to "Rounds". If a
   step caught something real, or found nothing in three games running, say so in "How we
   work", and give it more or less time. The bots and `npm run check` always stay.

If you aren't allowed to write outside the game's folder, ask the person. If they can't allow
it, keep those lines under "Taste" at the end of `NOTES.md`, and say that other games won't
know them. Move them to `../GAME-TASTE.md` as soon as you can.

Fewer rounds from game to game means that this works. If the count doesn't fall, the rules are
too vague or about the wrong things, so rewrite them.

Taste is a starting point, not a recipe. Give each new game one thing they haven't asked for,
or every game will come out the same.
