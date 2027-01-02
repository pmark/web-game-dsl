# Authoring a GameSpec

A GameSpec describes a game's rules as plain data. A simulation runs them one
fixed tick at a time. A renderer draws the snapshots and supplies pointer input.
Keep rules out of the renderer.

Before you design anything, look at what the engine can do:

1. Find each idea in the [reference's index](gamespec-reference.md#find-a-feature-by-idea).
   It leads to every option, with its limits and an example.
2. Read [what GameSpec can't do yet](#what-gamespec-cant-do-yet), so you don't
   plan around something that is missing.
3. For each rule of the form "when this happens, do that", copy the nearest
   [trigger recipe](gamespec-triggers.md).
4. Copy the nearest example below.
5. When order matters, such as what a lethal hit and a pickup do in the same
   tick, read [the tick order](../src/gamespec/README.md#tick-order-and-same-tick-priority).

If you are an agent making the game with someone, say "yes, and" to their ideas: take every one,
offer one of your own that makes theirs stronger, ask one easy question, and build theirs without
waiting. [The make-game skill](../template/skill/SKILL.md#find-the-fun-together) says how.

Use only the code in `src/gamespec`. The JSX, Phaser and bitECS code in
`src/deprecated` is an earlier prototype that GameSpec doesn't use.

## Work in your own folder

A game doesn't have to live in this repository. `npm run new -- ../my-game` makes a
folder for one, and `--from pond` fills it with a copy of an example. In that folder:

| This guide says | Use |
| --- | --- |
| `'../src/gamespec/simulation'` in an import | `'web-game-dsl/simulation'`, and the same for every other file there |
| `'./definition'`, for the type `GameDefinition` | `'web-game-dsl'` |
| `scaffold/game.ts` | `game.ts` |
| `npm run scaffold:stage` | `npm run dev` to see each change as you save it, and `npm run build` to make `dist/index.html` |
| `npm run check:fps -- <page>` | `npm run check:fps`, after a build |
| `npm run check:game -- sheepdog` | `npm run check:game` |
| `npm run trials -- sheepdog 40` | `npm run trials -- bot.ts 40` |

The engine, these guides and the examples are in `node_modules/web-game-dsl`. The
rest of this guide is written for a checkout of the repository.

## The smallest game

```ts
import { createSimulation } from '../src/gamespec/simulation';
import type { GameSpec } from '../src/gamespec/spec';

const spec: GameSpec = {
    version: 1,
    arena: { width: 20, height: 20 },
    counters: { coins: 0 },
    kinds: [
        { id: 'hero', radius: 1, movement: [{ type: 'pointer', speed: 1 }] },
        { id: 'coin', radius: 0.5 },
    ],
    spawns: [
        { kind: 'hero', tick: 0, at: { x: 2, y: 10 } },
        { kind: 'coin', tick: 0, at: { x: 10, y: 10 } },
    ],
    contacts: [
        {
            first: 'hero',
            second: 'coin',
            effects: [
                { type: 'remove', side: 'second' },
                { type: 'add', counter: 'coins', amount: 1 },
            ],
        },
    ],
    outcomes: [
        {
            result: 'won',
            when: { type: 'counter', counter: 'coins', comparison: 'at-least', value: 1 },
        },
    ],
};

const sim = createSimulation(spec);
let now = sim.snapshot();
while (now.status === 'running') now = sim.step({ x: 10, y: 10 });
```

To put it on a page, [stage it](#change-the-game) with the scaffold, which already
handles drawing, input and frame rate.

## Examples to copy

The library comes with a few case studies, each here to show one thing well. Its lesson builds the game step by step
from its real rules, with changes to try. Agents can read a lesson as text by adding `.md` to its address, as in
`https://pmark.github.io/web-game-dsl/learn/pond.md`:

| Lesson | What it shows |
| --- | --- |
| [Honey Hurry](https://pmark.github.io/web-game-dsl/learn/honey-hurry/) | A whole game in one short file of rules |
| [Tinderbox](https://pmark.github.io/web-game-dsl/learn/tinderbox/) | Powers that combine in ways nobody wrote down |
| [Pond](https://pmark.github.io/web-game-dsl/learn/pond/) | A world that runs itself |
| [Sheepdog](https://pmark.github.io/web-game-dsl/learn/sheepdog/), and [in 3D](https://pmark.github.io/web-game-dsl/learn/sheepdog-3d/) | Animals with minds of their own, and that the rules don't care how a game is drawn |
| [Star Tug](https://pmark.github.io/web-game-dsl/learn/star-tug/) | A whole game played with one gesture |
| [Map Sketch](https://pmark.github.io/web-game-dsl/learn/map-sketch/) | A map typed as text, that anyone can change |
| [Kitchen Sink](https://pmark.github.io/web-game-dsl/learn/kitchen-sink/) | Every option of the engine, working in one game |

`npm run new -- ../my-game --from pond` copies one into a folder of its own, except Tinderbox, Map Sketch and Kitchen Sink, which have pages of their own to read. For anything
narrower, look here. Games with a link to GitHub used to be in this repository and have moved to
an arcade. Their code is as it was then, so read them for the idea and check each option in
[the reference](gamespec-reference.md).

| Family | Runnable example to inspect |
| --- | --- |
| Movement and steering | collectionExample |
| Contact and proximity | collectionExample |
| Effects and health | defenseExample |
| Timers and cooldowns | defenseExample |
| Spawning and expiry | defenseExample |
| Drops: loot, splitting and chain reactions | chainReactionExample |
| Pictures and sound | [Chain Reaction](https://github.com/pmark/web-game-dsl/blob/819baaf/demos/chain-reaction/art.ts) |
| Exhaust, dust and explosions that feel the rules' forces | [Featherdown](https://github.com/pmark/web-game-dsl/blob/819baaf/demos/featherdown/art.ts) |
| Counters, states and transitions | courierExample |
| Target selection | defenseExample |
| Tags, statuses and limits | [Tinderbox](../demos/tinderbox/README.md) |
| Companions and orbiting equipment | [Tinderbox](../demos/tinderbox/README.md) |
| Shoves that knock on through a cluster, growing by eating, and rivals that think ahead | [Ring Out](https://github.com/pmark/web-game-dsl/blob/819baaf/demos/ring-out/README.md) |
| Solid things, crowds and knockback | [Ring Out](https://github.com/pmark/web-game-dsl/blob/819baaf/demos/ring-out/README.md) |
| A next level after a win, a little harder each time | [Sheepdog](../demos/sheepdog/README.md) |
| A swarm that grows and flows around obstacles, a load worth risking, and danger you can see coming | [Honey Hurry](../demos/honey-hurry/README.md) |
| A leader that stands out from its swarm | [Honey Hurry](#a-leader-that-stands-out-from-its-swarm) |
| Maps drawn as text | [Map Sketch](../demos/map-sketch/README.md) |
| Repeatable luck: loot, critical hits, random places | [Huddle](https://github.com/pmark/web-game-dsl/blob/819baaf/demos/huddle/README.md) |
| Followers that join and walk in a line | [Ducks in a Row](https://github.com/pmark/web-game-dsl/blob/819baaf/demos/ducks-in-a-row/README.md) |
| Merging two into one | [Huddle](https://github.com/pmark/web-game-dsl/blob/819baaf/demos/huddle/README.md) |
| Pushing things that glide, with a shovel that has a flat side and a round one | [Huddle](https://github.com/pmark/web-game-dsl/blob/819baaf/demos/huddle/README.md) |
| A number that makes a level or run, which players can type or roll with a die | [Cinder Keep's HUD](https://github.com/pmark/web-game-dsl/blob/819baaf/demos/cinder-keep/hud.tsx), with [createDice](gamespec-reference.md#createdice) |
| Levels dug from a seed, and an AI that finds fast routes | [Fathom](https://github.com/pmark/web-game-dsl/blob/819baaf/demos/fathom/README.md) |
| Endless generated levels, each proven winnable before anyone sees it, and a look before a dash | [Courier Run](https://github.com/pmark/web-game-dsl/blob/819baaf/demos/courier/README.md) |
| Racing ghosts: a bot's run at any pace, and your own best | [Fathom](https://github.com/pmark/web-game-dsl/blob/819baaf/demos/fathom/main.ts), with [recordGhost](gamespec-reference.md#recordghost) and [createGhosts](gamespec-reference.md#createghosts) |
| Power-ups that grant shooting, equipment or new movement | [Tinderbox](../demos/tinderbox/README.md) |
| Flicks, slingshots, sand, ice and things that bounce and roll | [Pocket Comet](https://github.com/pmark/web-game-dsl/blob/819baaf/demos/pocket-comet/README.md) |
| Gravity, thrust, wells, wind, and soft or hard landings | [Featherdown](https://github.com/pmark/web-game-dsl/blob/819baaf/demos/featherdown/README.md) |
| Flying over hills, a view that zooms, a thumb stick and a small map | [Far Orchard](https://github.com/pmark/web-game-dsl/blob/819baaf/demos/far-orchard/README.md) |
| Walking over hills, passengers with limited seats, and wind that turns shots around | [Yeti Airlift](https://github.com/pmark/web-game-dsl/blob/819baaf/demos/yeti-airlift/README.md) |
| A world that goes round, shooting the way you face, and catching what falls | [Lambs Away](https://github.com/pmark/web-game-dsl/blob/819baaf/demos/lambs-away/README.md) |
| A line that winds down and breaks in two, and cargo that spills | [Freight Line](https://github.com/pmark/web-game-dsl/blob/819baaf/demos/freight-line/README.md) |
| Ranks that march in step, and shooting only at what is above you | [Brass Parade](https://github.com/pmark/web-game-dsl/blob/819baaf/demos/brass-parade/README.md) |
| Bricks, a ball and a paddle that aims, and fire that spreads | [Rose Window](https://github.com/pmark/web-game-dsl/blob/819baaf/demos/rose-window/README.md) |
| A maze to run through, with four hunters that each think in their own way | [Moth Hour](https://github.com/pmark/web-game-dsl/blob/819baaf/demos/moth-hour/README.md) |
| A snake that grows, where every piece of its body does something | [Lantern Dragon](https://github.com/pmark/web-game-dsl/blob/819baaf/demos/lantern-dragon/README.md) |
| A world that goes on in every direction, whirlpools, and things that split | [Polar Eddy](https://github.com/pmark/web-game-dsl/blob/819baaf/demos/polar-eddy/README.md) |
| Tap to jump, driving over smooth hills that change your speed, two guns, and bombs that change the road | [Crater Post](https://github.com/pmark/web-game-dsl/blob/819baaf/demos/crater-post/README.md) |
| Enemies that learn how you move, and a second thumb that aims | [Wrong Foot](https://github.com/pmark/web-game-dsl/blob/819baaf/demos/wrong-foot/README.md) |
| Flicks in a game that the scaffold draws | [Star Tug](../demos/star-tug/README.md) |
| Escorting something that never stops, down a winding canyon with wind that bends shots, and a map of places to choose from | [Beacon Defense](https://github.com/pmark/web-game-dsl/blob/819baaf/demos/beacon-campaign/README.md) |
| A 3D scene behind the game, with a camera that directs itself | [3D background](#3d-background) |
| A whole game in 3D, with a camera that follows from behind | [Sheepdog 3D](../demos/sheepdog-3d/README.md) |
| Cliffs, water and a camera that turns to look down a canyon | [Beacon Defense 3D](https://github.com/pmark/web-game-dsl/blob/819baaf/demos/beacon-3d/README.md) |
| Flying through a 3D world, seen from behind, the side and above | [Stunt Jet](https://github.com/pmark/web-game-dsl/blob/819baaf/demos/stunt-jet/README.md) |
| Diving into a sea, hovering to pick people up, and flying on when nobody waits any more | [Stunt Jet Rescue](https://github.com/pmark/web-game-dsl/blob/819baaf/demos/stunt-jet-rescue/README.md) |
| Rewards for a defeat, and waves that wait for the last | [Cinder Keep](https://github.com/pmark/web-game-dsl/blob/819baaf/demos/cinder-keep/README.md) |
| Orders such as build, upgrade and sell | [Cinder Keep](https://github.com/pmark/web-game-dsl/blob/819baaf/demos/cinder-keep/README.md) |
| Three upgrades each, and two towers that trade places | [Ember Road](https://github.com/pmark/web-game-dsl/blob/819baaf/demos/ember-road/README.md) |
| A run of seeded rooms with upgrades and a saved unlock | [Cinder Keep](https://github.com/pmark/web-game-dsl/blob/819baaf/demos/cinder-keep/README.md) |
| Paths, and choosing a target by progress or health | [Ember Road](https://github.com/pmark/web-game-dsl/blob/819baaf/demos/ember-road/README.md) |
| Chasers that find their way around walls, a crowd to lead, and a ring that shows what a blast will reach | [Paint Tag](https://github.com/pmark/web-game-dsl/blob/819baaf/demos/paint-tag/README.md) |
| Crowds that run from you, and a gate that jams | [Sheepdog](../demos/sheepdog/README.md) |
| Particles moved by gravity, whirls, magnets and wind | [Undertow](https://github.com/pmark/web-game-dsl/blob/819baaf/demos/undertow/README.md) |
| Populations that rise and crash, and tapping to drop or catch | [Pond](../demos/pond/README.md) |
| Hearts, gold, buttons and menus in React | [Cinder Keep's HUD](https://github.com/pmark/web-game-dsl/blob/819baaf/demos/cinder-keep/hud.tsx) |
| An agent that follows a plan, and replays that judge it | [Corner Coach](https://github.com/pmark/web-game-dsl/blob/819baaf/demos/corner-coach/README.md) |

[Kitchen Sink](../demos/kitchen-sink/README.md) combines every family in one
finished game. Its tests fail when GameSpec gains an option that the game
doesn't use, so add new behaviors there too.

## What GameSpec can't do yet

Don't invent options for these. An unknown field is refused.
[Tests](../src/__tests__/gamespec-docs.test.ts) play the less obvious ways around
them and show how to write each one.

| Missing | What to do instead |
| --- | --- |
| Generated levels | Before you call `createSimulation`, use [`randomFrom`](gamespec-reference.md#randomfrom) to make the `spawns` or rows of letters for [readMap](#draw-a-map). For random spawns during play, set an [emitter's](gamespec-reference.md#emitter) `place` to `edge` or `anywhere`. [Chance](gamespec-reference.md#chance) covers drops, shots and effects. |
| Keys or a second pointer in the rules | `step` takes one point at a time. A key or a button on the page can give a [command](gamespec-reference.md#command) with `order`. For a second thumb that aims, give the scaffold a [`gun`](#a-world-larger-than-the-screen). For a button inside the arena, give an unseen `finger` kind `pointer` movement at a speed that crosses the arena in one tick. Let the hero `seek` it within a `range`, and place a `button` kind farther away with a `proximity` rule for the finger. |
| Editing the spec during a run | An upgrade can be a status, which can add a weapon, equipment, a new way to move, speed or tags. It lasts for good without a `duration`. Or turn the hero into a stronger kind with `become`, which keeps its statuses and wounds. Bigger changes go into the next run's spec. |
| Saving a run halfway | Store the points you passed to `step` and the orders you gave, with their ticks, and replay them. The same spec and input always give the same run. |
| A drop that sets a counter, or an amount that divides | Drops only add. To lose a combo when a coin is missed, let the coin drop an unseen kind with a `lifetime` of 2 on `expire`. Give the hero a `proximity` rule for that kind, with a `range` of the arena's width plus its height and [`set`](gamespec-reference.md#contacteffect-set) in its `enter`. |
| A swirling field, or a pull that weakens with distance | Movement rules go at a steady speed, and [`gravity`](../src/gamespec/README.md#18-gravity-thrust-and-speed) pulls a kind the same everywhere. For a well, let a wide unseen circle `launch` what is in it with `adds` and a negative `speed`. That pull is even, so put a smaller circle inside for a stronger middle. |
| Holding a button to fire an engine | Give the order again from the page on every tick, as [Featherdown](https://github.com/pmark/web-game-dsl/blob/819baaf/demos/featherdown/README.md) does in `ticked`. |
| Running away around walls | `seek` and `pointer` find a way around walls with `route`, but `flee` runs straight and gets stuck in corners. Give it somewhere to drift back to, as [Sheepdog](../demos/sheepdog/spec.ts) does. |
| Shapes other than circles and [boxes](../src/gamespec/README.md#20-boxes-bricks-paddles-walls-and-platforms), or boxes that turn | Use several circles that a kind carries, each with a [`mount`](gamespec-reference.md#movement-mount), as the shovel in [Huddle](https://github.com/pmark/web-game-dsl/blob/819baaf/demos/huddle/spec.ts) has. They turn with it. |
| A pause before the same enemy can hurt you again | Use `proximity`, which acts once per approach. Or apply a short status whose `damage` repeats every few ticks while they touch. The first damage comes one interval after the touch. For lives in a counter, apply a status that `carries` a `knock` with a `lifetime` of 1 and a drop of -1. Renewing the status brings no second one, so the rest of its `duration` is safe, as in [Far Orchard](https://github.com/pmark/web-game-dsl/blob/819baaf/demos/far-orchard/spec.ts). |
| Two emitters in one kind's data, or a built-in aura | A status can add an `emitter` while it lasts. For one that is always there, carry a second kind that has its own `emitter`, or a wide `radius` for an aura. An `orbit` with a `distance` of 0.01 keeps it on its owner. |
| Needing two things at once, such as 10 coins and a key | A condition tests one thing. Put `states` in a row, one for each goal. |
| Movement, emitters or proximity that depend on the state | Only contacts, spawns, timers and commands take a `state`. |
| Stopping something from shooting | A status with `speed` 0 stops steering, not emitters. If a weapon has to stop, grant it with a status and `clears` that status. |
| Rules that depend on an entity's own health | Only `defeat` reacts to health. A boss's second phase can be a new kind that the first one drops. |
| Endless waves | A `spawn` happens once, or once each time its `state` begins, so two states that lead to each other repeat their waves. Or give an `emitter` to a kind that stands still, and set `limits`. |
| Drawing, sound, menus or saving in the rules | These belong to the page, and the engine helps with the first three: see [3D background](#3d-background), [A whole game in 3D](#a-whole-game-in-3d), [Pictures and sound](#pictures-and-sound) and [Add a HUD or menus with React](#add-a-hud-or-menus-with-react). For effects of your own, a snapshot's `left` says what was defeated, expired or removed. Nothing reports a bounce. The page saves [for each player](#save-for-each-player). |
| Music or looping sound | Sounds play once. For music, use the browser's own audio, starting it after a tap. |

## After a win

When a run ends, the page says how it went, shows the best so far and offers to play
again. A game needs nothing for that. It counts the time that a win took, or the counter
that `score` names, where more is better.

To go on, give the scaffold `next`. The page then also offers **Next level**:

```ts
const rules = (level: number): GameSpec => ({
    // The rules, with one number that depends on the level, such as:
    // speed: 0.1 + 0.01 * (level - 1)
});
export const game: GameDefinition = {
    spec: rules(1),
    next: (level) => (level <= 10 ? rules(level) : undefined),
    // ...
};
```

- **Start with one number.** The same level a little harder is the lightest way to go on,
  and it shows soon whether people want more. [Sheepdog](../demos/sheepdog/README.md)
  sends its wolves 7% sooner each time.
- **What a level is stays your choice.** `next` can as well bring in a new enemy, pick
  from a list of levels that you drew, or make one with
  [`randomFrom`](gamespec-reference.md#randomfrom) and the level's number.
- **Return `undefined` after the last level.** Without `next` the game is one level.
- **Every level needs the same kinds, statuses, counters and arena size.** Declare an
  enemy in level 1 even if it first comes in level 5. Staging checks the first 30 levels.
- **The `tally` stays the same in every level.** So an `until` or a `goal` in it can't
  change with the level. For a time limit that does, count down a counter and show that.
- **Check that every level can be won.** Give `specFor` in `bot.ts` a level too, and play
  the first, a middle and the last one with the bots. If a level has a fixed `seed`,
  play that one, because a single unlucky seed can't be won.

A lost level is tried again, and Start over goes back to where this game began. The page remembers the
farthest level on this device, and offers it beside level 1. A page of your own
makes the same screen with `show` of [createScreen](gamespec-reference.md#createscreen).

## Several levels

For an arcade game, whose score and lives go on from level to level until one is lost,
give the scaffold `levels` as well as `spec`, and no `next`. [Hen Weather](https://github.com/pmark/web-game-dsl/blob/819baaf/demos/hen-weather/README.md) is a small
one to copy.

```ts
export const levels: Levels = {
    carries: ['score', 'lives'], // Counters that go on into the next level.
    score: 'score', // The page keeps the best of this one.
    spec: ({ level, seed, carried }) => {
        const spec = rules(level);
        return { ...spec, seed, counters: { ...spec.counters, ...carried } };
    },
};
export const game: GameDefinition = {
    levels,
    spec: levels.spec({ level: 1, seed: 1, carried: {} }),
    // ...
};
```

- **A win starts the next level** and a loss ends the game. The page shows the
  level, the final score and the best score, and has a Pause button.
- **Every level needs the same kinds, statuses, counters and arena size**, because
  the page sets up its pictures and sounds once. Staging checks the first 30 levels.
- **Things can outlive a level** as counters. In
  [Ember Rain](https://github.com/pmark/web-game-dsl/blob/819baaf/demos/ember-rain/README.md) each house has one, which says
  whether the next level starts with it.
- **Tune with `playLevels`.** It plays whole games without a screen, and says
  which level each player got to. A good player should get much further than a
  careless one, and one that does nothing should lose early.

## A hundred levels

A small game can have a hundred levels that differ, get harder and can all be won, without
anybody drawing them by hand. [`createLevelMaker`](gamespec-reference.md#createlevelmaker)
does the choosing. Copy [Courier Run](https://github.com/pmark/web-game-dsl/blob/819baaf/demos/courier/README.md) if a search can judge your levels,
and [Huddle](https://github.com/pmark/web-game-dsl/blob/819baaf/demos/huddle/README.md) or [the longer Honey Hurry](https://github.com/pmark/web-game-dsl/blob/819baaf/demos/honey-hurry/README.md) if bots
have to play them. That Honey Hurry keeps its first level's rules as they were and adds each new thing beside them.

**1. Write one line for each level.** The words are yours. The list decides when a new thing
arrives, what it is mixed with, and where the rests are.

```ts
const LIST = readRecipes(`
    First Dash: car
    Both Ways: car scooter
    Rush Hour: scooter car scooter | rush
`);
```

About 15 parts and 5 twists are enough for a hundred mixes, and the later ones can be older ones
put together in a new way: two that alternate, all at once, twice as fast.

A table of pictures may only name kinds that a level has, so declare every kind in every level, and
leave out only the `spawns`.

**2. Give the maker three functions.**

```ts
const maker = createLevelMaker({
    // Draws a level at random from its line. It may be impossible.
    draft: (level, random) => streetFrom(LIST[level - 1] ?? anything(random), level, random),
    // How easy it is, from 1 down to 0, or nothing if it can't be won.
    judge: (street) => ({ ease: partOfRunsWon(street) }),
    // How easy it should be. Each ten levels start with a breather.
    eases: easeCurve({ from: 0.9, to: 0.1 }),
});
```

It draws until a level is near the right ease, and never keeps one that can't be won. Add `proven` to
let a bot win each one by the real rules before anybody sees it.

**3. Choose how to judge.** This is the only part that depends on the kind of game.

| The game | How to judge |
| --- | --- |
| Everything that moves repeats, and the player crosses it | [`createCrossing`](gamespec-reference.md#createcrossing) searches every way across in milliseconds |
| Anything else | A clumsy bot plays it some 20 times with [`playOut`](gamespec-reference.md#playout), always from the same seeds. The ease is the part it wins, or how much it had left |

**4. Decide when to judge.**

- **While somebody plays**, if it takes less than about half a second on a computer. Call `maker.ahead(level + 1, seed + 1)`
  when a level starts, and the next one is ready when it is needed. Make `judge` a generator that
  yields every few milliseconds. Every game then has new levels, and they never end.
- **Ahead of time**, if it is slower. `npm run pick:levels -- demos/my-game/levels.ts` finds the draft of every level and
  writes them to `picks.ts` beside that file, which has to export `maker` and `LEVELS`.
  Start with a `picks.ts` that says `export const picks = [];`. Give them as `picks`, and expect `maker.stale()` to be empty in a test. The levels are then the same for everyone.

**5. Let players go on where they were.** Nobody plays a hundred levels in one go, so the page does this by itself, for each player:

- **Continue** goes on from the start of the last level. With `levels` that is a saved game, with the score and lives it had, until it is lost.
- **Levels** shows a tile for every level that was reached, on the title, in the Pause menu and after a game.
  With `levels`, a chosen level starts with the counters that `spec` gives when `carried` is empty, or with those of `camps`. So check that
  every level can be started that way.

With `levels`, `camps` also lets a new game start at the farthest of every tenth level. `called`, or `name` in `levels`, gives each level its name.

Then look at them. `?level=37` in the page's address starts there, and keeps no scores. Print the ease of all of them too: a level that
stays much too easy needs one more part, and one with hardly any winnable drafts needs one less.

## Places to choose from

For a journey, where a win opens the next places and the player taps one on a map, give the
scaffold `places`, and no `next` or `levels`:

```ts
export const places: Places = {
    start: 'harbor',
    nodes: [
        { id: 'harbor', name: 'Harbor', about: 'Leave the harbor.', next: ['reef', 'strait'], spec: rules(harbor) },
        { id: 'reef', name: 'Reef', about: 'Whirlpools.', next: [], spec: (hearts) => rules(reef, hearts) },
        { id: 'strait', name: 'Strait', about: 'Hard wind.', next: [], spec: (hearts) => rules(strait, hearts) },
    ],
    map: {
        rows: [
            '........',
            '.R...S..',
            '...~....',
            '........',
            '...H....',
            '........',
        ],
        legend: {
            '.': null,
            '~': { picture: wave },
            H: { place: 'harbor', picture: town, size: 2.5 },
            R: { place: 'reef', picture: whirlpool, size: 2.5 },
            S: { place: 'strait', picture: cliffs, size: 2.5 },
        },
        floor: '#1c566d',
        road: '#ffe0a3',
    },
    marks: { counter: 'hearts', most: 3, color: '#ff6a5e' },
};
export const game: GameDefinition = {
    spec: rules(harbor), // The rules of its start.
    places,
    // ...
};
```

- **The map is a drawing.** Each place is one letter with a picture to tap, and other letters are
  scenery. The roads draw themselves from `next`. Closed places are dark, and the one to play
  next glows, so nobody has to read. Make the drawing a little less tall than the game, because
  the `about` of the glowing place goes under it. A place needs a `size` of a quarter to a third of
  the width, for thumbs on small phones.
- **What was won is kept** on the device under the game's `title`, so the journey goes on after
  the page closes. Pause has the map too, with a way back. **New journey** on the map starts it afresh, after asking. A bot's wins with
  `?autoplay` aren't kept.
- **Every open place can be played again.** Both sides of a fork stay open.
- **`marks`** say how well a place was won, by a counter such as the hearts that were left. The best
  of each place shows as dots on the map. All of them added up go to every `spec` that is a function, so
  what was won in one place can help in the others. That is a reason to go back.
  Let `gives` say on the map what they give.
- **A loss offers the same place again,** and Start over plays the same place.
- **Every place needs the same kinds, statuses, counters and arena size.** Staging checks them all,
  with no marks and with all of them.
- **Check every place with the bots.** Let `specFor` in `bot.ts` go through them in turn, as
  [Beacon Defense](https://github.com/pmark/web-game-dsl/blob/819baaf/demos/beacon-campaign/bot.ts) does. Then test that a careless player
  still loses with every mark, as [its tests](https://github.com/pmark/web-game-dsl/blob/819baaf/demos/beacon-campaign/beacon-campaign.test.ts) do.

A page of your own can use the pieces: [createWorldMap](gamespec-reference.md#createworldmap) says
which places are open, [createAreaMap](gamespec-reference.md#createareamap) makes the picture for
the `cover` of a menu, and [openRecord](gamespec-reference.md#openrecord) keeps the progress.

## Save for each player

Everything that is saved belongs to whoever plays. A game by itself has one player, whom nobody
has to make. Where many games share an address, such as the page of all games, people choose
who plays there by tapping an animal, and every game then goes on from that person's progress.
A game does nothing for this and never learns who plays, as long as it saves with these:

| To keep | Use |
| --- | --- |
| A best score or time | `score` or `levels` in the scaffold, or [createBest](gamespec-reference.md#createbest) |
| Places that were won | [`places`](#places-to-choose-from) in the scaffold |
| Coins, hats or anything else that is a counter | `keeps` in the scaffold |
| The best run of a level, to race | [createGhosts](gamespec-reference.md#createghosts) |
| Anything else that JSON can hold | [openRecord](gamespec-reference.md#openrecord), on a page of your own |

With `keeps`, a counter goes on from one game to the next:

```ts
export const game: GameDefinition = {
    spec, // With counters: { coins: 0, lives: 3 }
    keeps: ['coins'],
    // ...
};
```

- **The rules start with what the player has.** A [command](gamespec-reference.md#command) can
  take coins as its `cost`, and a transition can wait until there are enough. The `coins` in the
  `spec` are only for someone new.
- **An ability to find,** as in Mega Man, is a counter that starts at 0, and contacts with a
  [`when`](gamespec-reference.md#contact) that asks for 1. One rule then works in every level. Show something out of reach early, so
  that coming back with the ability is a treat. When it is won, stop everything for a moment, show it on the hero from
  then on, and let the player set it off. One that just happens isn't noticed. Copy the recipe [Find an ability, or a key](gamespec-triggers.md#find-an-ability-or-a-key).
- **It is kept when a run is paused, given up or over,** so nobody loses coins. Leaving the page
  pauses. Don't keep a counter that a run has to start afresh with, such as lives.
  Keep only amounts: what two open tabs earn is added up, which makes no sense for a level's number.
- **Bots start with the `spec`.** Also play it with many coins, because a game that is fair for
  someone new can be too easy for someone rich.
- **`players: true`** shows who plays on the title of a game that lives by itself, so that a
  family can take turns. Without it, the title shows that once a device has a second player.

Never use `localStorage` in a game, because everyone would share what it holds. A test fails for a
game under `demos/` that does. For one that already did, [adoptSave](gamespec-reference.md#adoptsave)
moves what it stored to the first player. Progress stays in one browser: it doesn't follow a
player to another device or another address, and Safari deletes it after a week without a visit
unless the page is on the Home Screen.

A page that lists games gets the same button from
[createPlayerButton](gamespec-reference.md#createplayerbutton), as [an earlier version of this site](https://github.com/pmark/web-game-dsl/blob/3f0d0d9/site/player.ts) did.

## A world larger than the screen

The rules don't change: make the arena as wide as you like. Give the scaffold a
`view`, and the page shows a part of it that follows one kind.
[Far Orchard](https://github.com/pmark/web-game-dsl/blob/819baaf/demos/far-orchard/game.ts) uses everything here.

```ts
const land = ({ seed }: { seed: number }) =>
    createTerrain(hills({ seed, width: 110, high: 24, low: 37, flats: [{ x: 12, half: 4 }] }));
// In the rules, the ground is a row of still circles just under that line:
const ground = land({ seed }).crust(0.9, 0.8).map((at) => ({ kind: 'ground', tick: 0, at }));
// In the definition:
view: { width: 28, height: 42, follows: 'ship', closest: 1.75, within: 13 },
land: { of: land, colors: ['#3f7a6b', '#2b5560', '#1d2f4a'], line: '#a8e0b0' },
pilot: { kind: 'ship', command: 'fly', top: 0.38, thrust: 0.02, gravity: 0.006 },
```

- **`view`** zooms in as its kind comes near the ground, and out as it climbs.
  Leave out `closest` for a view that only follows.
- **`shapes: { middle: {}, wide: {} }`** also gives the game a wider picture for a short
  phone or tablet, and one for a laptop, and the page takes whichever looks best. Play
  each. Where seeing farther makes it easier, as in a game that drives by itself, give that
  shape a smaller `ahead`. A game that shows its whole arena can have them too: its `scene`
  then draws on past the arena, from `sides.left` to `sides.right`. A page that calls
  `createScreen` itself gives it `beside`, which paints such scenery without changing the game.
- **`warnings`** put an arrow at the edge for an enemy that can shoot from out of sight.
- **`layers`** are scenery between the sky and the game. A low `depth` moves
  slowly, so it looks far away. [ridge](gamespec-reference.md#ridge) makes hills and
  mountains (give a far one a `deep`, so a phone doesn't paint what nearer ones cover),
  [weather](gamespec-reference.md#weather) makes snow, rain or dust, and
  [ripples](gamespec-reference.md#ripples) makes waves that come and go, and its
  `strength` keeps them off the land or gathers them under a moon.
  They work without a `view` too. Give a function of the level's rules when levels differ.
  `paintSky` and `glowPicture` in the same file help with the rest.
- **`land`** draws the ground. `at` gives its height, to put trees and houses on.
- **People and cars** stay on the hills with `gravity`, a solid ground, and a `seek`,
  `patrol` or `pointer` whose `axis` is `x`. A `seek` that `rolls` goes faster downhill
  and slower uphill.
- **Smooth hills** come from [smooth](gamespec-reference.md#smooth) around `hills`. What
  has `lies: true` in its look tilts with the land, such as a crater or a rock.
  [Crater Post](https://github.com/pmark/web-game-dsl/blob/819baaf/demos/crater-post/spec.ts) has all three.
- **A world that goes round** needs `loops` in the spec's
  [arena](gamespec-reference.md#gamespec), with the player's kind, and `loops: true` for
  `hills` and `createTerrain`. The view, the small map and the drawing follow by
  themselves. [Lambs Away](https://github.com/pmark/web-game-dsl/blob/819baaf/demos/lambs-away/spec.ts) shows it.
  With `loopsY` too, it goes on in every direction, as the sea in
  [Polar Eddy](https://github.com/pmark/web-game-dsl/blob/819baaf/demos/polar-eddy/spec.ts) does.
- **A world seen from above** is a `ground`, painted once in arena units. The view and the
  `radar` each show their part of that picture, so it can have as much in it as you like.
- **A winding canyon, river or road** comes from
  [createCanyon](gamespec-reference.md#createcanyon). Its `course` is a
  [path](gamespec-reference.md#path) for whatever travels it, its `banks` are still circles that make the cliffs
  solid, and `paint` draws it. [Beacon Defense](https://github.com/pmark/web-game-dsl/blob/819baaf/demos/beacon-campaign/spec.ts) shows all three.
- **Wind or a current** is a wide unseen circle whose `launch` has `adds` and a `way`. It
  bends shots too, if they have a contact with it. It doesn't move whoever is steered, because
  steering comes before a launch. A `push` with a `share` of 0, a small `distance` and a `way`
  does: they still steer, and drift along. [Honey Hurry](../demos/honey-hurry/README.md) has both a
  breeze that shows which way and the wind after it.
- **A whirlpool** is a wide unseen circle with two `launch` effects that `adds`: one
  with a negative `speed` that pulls, and one with `around`.
- **`pilot`** flies a kind with a stick that appears under the thumb. The kind
  needs a [command](gamespec-reference.md#command) with a `launch` that `adds`. Its bot can fly
  the same way with [createPilot](gamespec-reference.md#createpilot).
- **Something that never stops**, such as a snake, a dragon or a car, is a `pilot` with
  `turns`, the most it turns in a tick. Its command needs a `launch` without `adds`. It
  works without a `view` too. [Lantern Dragon](https://github.com/pmark/web-game-dsl/blob/819baaf/demos/lantern-dragon/spec.ts) shows it.
- **Running through a maze** is a `pilot` with `lanes`. A swipe waits for the next opening
  that way. Its `cell` is the one in your [map](#draw-a-map), and its kind needs a `friction`
  of at least its speed, to stand still at a wall. [Moth Hour](https://github.com/pmark/web-game-dsl/blob/819baaf/demos/moth-hour/spec.ts)
  shows it, and its `scene` draws the walls from the level's `spawns`, which is much faster
  than a picture for each. Hunters that keep to the same lanes `prowl`.
- **Walking with one thumb and aiming with the other** is a `pilot` and a `gun`, which
  don't need a `view`. The gun's command has a `spawn` with a `speed`, and a `cost` that a
  timer fills up for how fast it shoots. Thumbs can stay in the space under the game, so make
  the arena nearly as wide as it is tall to leave some. [Wrong Foot](https://github.com/pmark/web-game-dsl/blob/819baaf/demos/wrong-foot/spec.ts) shows it.
- **An opponent that learns** is a `mind`. It gets every snapshot, points a kind that has
  `pointer` movement, and can give orders. [createForesight](gamespec-reference.md#createforesight)
  is a small neural network that learns one player's habits and says where they will be.
  Let enemies `seek` or `aim` at the kind it points, and draw that kind, so that the
  player can see the guess and fool it.
- **`exhaust`** sprays sparks behind the pilot. They feel the wells in the rules. With
  `wake` it is the wake of a boat, which comes from the back however the engine pushes.
- **A gun that only shoots ahead** has a `within` in its emitter's `aim` or `near`, the
  degrees to either side of the way it moves. `scanner` pulses radar arcs there
  while something is in range but outside the cone, and they fade when the gun can shoot.
  [Polar Eddy](https://github.com/pmark/web-game-dsl/blob/819baaf/demos/polar-eddy/spec.ts) has both.
- **`radar`** is a small map of the whole arena. **`fades`** darkens the sky as a
  counter runs out.

Run the rules about 30 times a second for flying, with `ticksPerSecond`. Large
gradients and pictures are the slowest things to draw on a phone, and one path
that covers the screen is slow too. For a wide field, use a
[ring](gamespec-reference.md#ringpicture) picture, and flat
colors for anything else that moves across the screen.

## Draw a map

Don't type coordinates for a room, maze or level. Draw it, and let
[readMap](../src/gamespec/map.ts) make the `arena` and `spawns`:

```ts
const map: MapSpec = {
    rows: [
        '########',
        '#P..~~g#',
        '#..##..#',
        '#...b..#',
        '########',
    ],
    legend: { '#': 'wall', '.': null, '~': 'bog', P: 'hero', b: 'bat', g: 'gem' },
};
const { arena, spawns, at } = readMap(map);
const spec: GameSpec = { version: 1, arena, spawns, counters: { gems: at.g.length }, /* kinds, contacts, … */ };
```

- A letter only says where a thing is. Its kind, tags and contacts say what it
  does, so one `walker` and `bog` rule covers every bog on every map.
- `cell` sets the size of a cell in arena units. A wall's `radius` should be half
  of it. Make walls solid with a `push` contact.
- Use an object in the legend to say more: `{ kind: 'bat', tick: 120 }` starts
  later, `state` puts it in a wave and `health` starts it wounded.
- Use a list for a gate that every wave comes through:
  `G: [{ kind: 'imp', state: 'one' }, { kind: 'bat', state: 'two', tick: 24 }]`.
- To draw a road, add `paths: [{ id: 'road', from: 'S', to: 'K', along: '=' }]`.
  `readMap` returns its corners in `paths`, ready for the spec's own `paths`.
  Kinds follow it with a [path](gamespec-reference.md#path) movement rule. The
  road must be one cell wide and can't run beside itself.
- Check your work without seeing it. A bad drawing throws an error that lists
  every wrong row and letter. Then print
  `describeMap(map, { from: 'P', blocks: ['#'] })`, which counts each letter and
  names whatever can't be walked to.
- Count letters with care in wide rows. That is where models slip.

`seek` and `pointer` walk straight and get stuck behind walls, unless you give them
[`route: true`](../src/gamespec/README.md#17-ways-around-walls-route).
[Map Sketch](../demos/map-sketch/README.md) is a game with a map you can edit
while it runs.

## Rules that combine

Emergent play comes from rules that feed each other, not from rules for pairs.
[Tinderbox](../demos/tinderbox/README.md) shows how:

- Name a tag such as `flammable`, not a kind. A new enemy then joins every rule
  that fits it.
- Let a status grant a tag. Burning things are `hot`, and one rule says hot
  things light flammable ones, so fire spreads by itself.
- Apply the same rules to the player and the enemies.
- If two upgrades need a rule of their own to work together, look for the tag
  that is missing.
- Set `limits` in any game where entities can create entities.

The upstream repository runs the examples and traces with `npm test -- --runInBand src/__tests__/gamespec-families.test.ts`. The starter uses collectionExample. Change its data in the upstream checkout, validate with createSimulation, and replay the same pointer inputs twice. A copied Lab experiment is static output. Regenerate it from the source checkout after changes.

## Check that a game is worth playing

Bots can't tell you that a game is fun, but they can tell you that it can't be won,
that it wins itself, or that thinking doesn't help. Write a few players in the
game's `bot.ts`: one that does nothing, one that acts without looking, and one that
plays the way you hope a person will. Export them as `players`, with a `specFor`
that makes the game for a seed, and play them:

```sh
npm run trials -- sheepdog 40   # 40 runs with each bot
```

```text
idle         won 0, lost 40, stuck 0
chaser       won 0, lost 40, stuck 0
herder       won 6, lost 34, stuck 0
guard        won 39, lost 1, stuck 0
```

What to look for:

- The thoughtful player wins far more often than the others. If a careless one
  does as well, the choices in the game don't matter yet.
- `stuck` is 0. A run that never ends is a bug.
- Test the gap with [`runTrials`](gamespec-reference.md#runtrials) on a few seeds, so
  that later tuning can't close it unnoticed.

## Refuse a broken game

```sh
npm run check:game -- sheepdog
```

This plays a game that uses the scaffold, with the players in its `bot.ts` and with
habits of its own: doing nothing, going in circles, always going to the nearest of a
kind and pressing everything, or holding one direction for a `pilot`. The last of `players` counts as the thoughtful one,
unless `bot.ts` exports its name as `thoughtful`. One named `late` or `slow` isn't
counted as a habit. It takes from a second to about two minutes. A `FAIL` blocks the
game, and a `WARN` is for you to look into.

| Finding | What is wrong | Result |
| --- | --- | --- |
| `hero-under-finger` | The hero goes to the finger, which hides it. [Choose the controls](#choose-the-controls) says what may | `FAIL` |
| `quiet-start` | Nothing moves or appears in the first two seconds | `FAIL`, or `WARN` in a game of taps and flicks |
| `never-ends` | A run goes on for ten minutes | `FAIL` for the thoughtful player, `WARN` for others |
| `no-win`, `no-loss` | The thoughtful player never wins, or nobody ever loses | `FAIL` |
| `habit-wins` | A simple habit does as well as thinking | `FAIL`, or `WARN` when the thoughtful player won all six levels and only another player of `bot.ts` ties |
| `slow-player-loses` | Seeing the game 0.4 seconds late, the thoughtful player loses the first level | `FAIL` under 4 of 10, `WARN` under 7. Only `WARN` for a `pilot` or `gun`, which a late bot flies badly |
| `hidden-danger` | A timer takes what the player earned, or health, and nothing appears, changes or sounds in the three seconds before. A counter on the page that a timer drains in steps of at most a quarter of its start is fine | `FAIL` |
| `sudden-loss` | More than one loss in ten came with nothing moving near the player, no sound or burst before it, and no clock or counter on the page that runs out in small steps | `FAIL`, or `WARN` for a time limit while a counter goes up |
| `silent-loss` | Losing makes no sound or burst | `WARN` |
| `words-only` | The game has pictures but no [`howTo`](#say-how-to-play-in-pictures), so only someone who reads can learn it from the title screen | `WARN` |
| `how-to` | Its `howTo` names a picture that is missing, says too much, or the game has no `sprites` to draw it with. The page then shows the words | `FAIL` |
| `unused-rules`, `useless-rules` | Rules that never acted, or that change nothing when they are taken out | `WARN`, or `FAIL` for more than a quarter of the rules |

Bots only find what they run into, so a rule in `unused-rules` may only need a
better bot. When the person who owns the game wants to keep something that is
refused, write their reason in `bot.ts`. It then shows as `ACCEPTED`. Never accept one for them:

```ts
export const accepted = { 'quiet-start': 'A puzzle: they want time to think' };
```

It can't tell whether a hunter can be shaken off, whether a warning is easy to
see, or whether the game is fun. Someone has to play it for that.

## Add an option to the engine

1. Describe it in a comment where it is declared in `src/gamespec`. For a new
   mechanic, list the game ideas it serves after `@ideas` and give one value after
   `@example`. Tag a type that isn't a mechanic with `@plain` instead.
2. Run `npm run docs:reference`, which rewrites the [reference](gamespec-reference.md).
   Never edit the reference by hand.
3. Remove it from [what GameSpec can't do yet](#what-gamespec-cant-do-yet) if it
   is listed there.
4. If it changes the order things happen in, update the
   [engine README](../src/gamespec/README.md).
5. Use it in [Kitchen Sink](../demos/kitchen-sink/README.md).
6. If it is a new kind of trigger, or makes a [recipe](gamespec-triggers.md)
   shorter, update the recipes. Tests run them as written.

`npm test` fails if step 1, 2 or 5 is missing, if an example doesn't fit its
type, or if a link in these guides is broken.

## Publish a case study

Keep these few. One belongs here only if it shows something about the library that no other
one does, in as little code as possible. A game that is here to be played belongs in an arcade.

Every directory under `demos/` is published at
`https://pmark.github.io/web-game-dsl/<directory>/` when it merges to `main`. [The site's list](../site/games.mjs)
has their order, a line about each and the moment a picture is taken. One that isn't in the list
gets a page that nothing leads to. [`site/moved.mjs`](../site/moved.mjs) has the old addresses of games that moved to the arcade.

Each one in the list needs a lesson, which shows how to make a game like it. It is one file in
[`site/lessons/`](../site/lessons/lesson.ts), and becomes a page at `learn/<directory>/` and plain text for agents
at `learn/<directory>.md`. Don't copy rules into it:

- A step names what it `adds`, such as a kind, a status or a counter. What the step shows and plays is the game's
  own `spec`, without the rules that need something from a later step. Use `waits` for a rule that needs nothing new.
- A twist is a function that changes the finished rules. The page works out which lines are new.
- A test checks that every step runs, and that the last one is the finished game.

The library's [homepage](https://pmark.github.io/web-game-dsl/) runs the rules in
[`site/home-rules.ts`](../site/home-rules.ts), and the README shows the same ones.
After changing them, change the README too: a test compares the two.

To see the site first:

```sh
npm run site:build -- /tmp/site   # a new directory; CHROME_PATH works as above
npx vite preview --outDir /tmp/site
```

The build plays each game to take its picture. A game that throws an error or
has no canvas stops the whole site from publishing, so the same build runs on
every pull request that touches a game.

## Stage a Lab experiment

In a clean Web Game DSL checkout at the reviewed commit, run `npm ci`, then
`npm run scaffold:stage -- /path/to/new-experiment`. Copy the resulting directory
into the Lab's experiments directory using a lowercase hyphenated name. It
contains a self-contained index.html and experiment.json and needs no network
or build step to play. The command refuses to overwrite an existing directory.

Record `git rev-parse HEAD` with the handoff. To reproduce, extract that exact
revision with `git archive <commit> | tar -x -C <empty-directory>`, run
`npm ci` there and repeat the staging command. Edit scaffold/main.ts to select
or adapt a spec in the source checkout, then generate a new directory. Keep the
renderer limited to snapshot drawing and input.

## Choose the controls

New games use these controls, so a player who knows one game can play the next. Ask what
the player does, and take the first row that fits:

| The player | Control | How to get it | Examples |
| --- | --- | --- | --- |
| Moves and aims in different directions at once | Two joysticks | A [`pilot`](gamespec-reference.md#pilotoptions) and a `gun` | Wrong Foot |
| Leads one character, which stops when they let go | Joystick | `pointer` movement, and nothing else | Honey Hurry, Sheepdog, Tinderbox, Stunt Jet |
| Flies, sails or leads something that drifts, falls, can't stop or keeps to lanes | Joystick, with a pilot | A `pilot` | Beacon Defense, Polar Eddy, Yeti Airlift, Lantern Dragon, Moth Hour |
| Slides something along one line | It follows the finger, or in 3D the joystick | `pointer` movement with an `axis` | Rose Window, Hen Weather, Brass Parade |
| Throws or launches, then watches | Pull back and let go | `flick` | Star Tug, Pocket Comet |
| Picks places or things, and leads nobody | Tap them | `tap`, or `tools` with a `tap` | Pond, Ember Rain, Ember Road |
| Only decides when | Tap anywhere | `tap` with `holds` | Crater Post |

- **A character never goes to the finger,** because the finger then hides it and what comes at
  it. Only a paddle follows the finger, and an
  unseen kind or a tool, such as Chain Reaction's match, that is at a tap at once to put
  something down. `npm run check:game` refuses
  any other game that does.
- **If two rows fit,** take the one that keeps the thumb off what the player has to watch. If
  both do, take the one that needs fewer thumbs.
- **What is done now and then is a button,** beside any of these, such as Bark in Sheepdog. Use
  `tools` for it. What is done all the time should happen by itself, such as shooting at whatever is near.
- **A vehicle has the joystick too,** not buttons to turn and to go. The player points
  where to go, and the pilot does the turning and the braking. Only a game that is about
  handling the engine, as Featherdown is, needs controls of its own.
- **Say it in the instructions** with the same words: "Slide your thumb to" run, fly or sail.

The scaffold reads the rules and picks the control, so leave `steer` out. The thumb may
land anywhere on the page, also under the game, and the panel's joystick leans with it. Holding still moves nothing, and
sliding moves the kind that way. The arrow keys and WASD do the same. A small slide is slow, and
the speed rises on a curve up to the movement's `speed`: half a slide is a third of it. A `pilot`
does the same, unless it `turns` or keeps to `lanes`, where only the way counts. For a game about where to go and not
how fast, `steer: 'steady'` always goes at full speed. A `route` is only for something that is
sent to a place, such as an enemy or a bot, so walls need a [`push`](gamespec-reference.md#push) to stop
whoever has the joystick.

A page of your own gets the same joystick from `joystick: 'gradual'` in
[play](gamespec-reference.md#play). It is one file, [joystick.ts](../src/gamespec/joystick.ts), so a
change there reaches every game.

**Players are shown that a thumb works anywhere.** When play first begins, a hand slides over
the game with the words "Slide anywhere" while the panel's joystick leans with it, until the
first touch. From then on, a ring appears under a thumb that lands anywhere but on the
joystick. All of it comes with the joystick. A page that plays itself turns the hand off with
`teaches` in [play](gamespec-reference.md#play).

## Say how to play in pictures

Many players can't read yet, and the rest don't want to. Give the game a `howTo`, and its
title and Pause menus show three pictures in place of the words: what to do, what to get,
and what to keep away from.

```ts
howTo: {
    hand: 'stick',
    hero: 'queen',
    do: 'Slide anywhere',
    get: { pictures: ['flower', 'openHive'], words: 'Flowers, then home' },
    avoid: { pictures: ['bramble', 'cloud'], words: 'Watch out' },
    say: 'Fly to the flowers. Then bring everyone home.',
},
```

- **The pictures are the game's own,** named as in `sprites.pictures`, so the bee on the
  card is the bee on the screen.
- **`hand` is what the thumb does:** `stick`, `tap`, `slide`, `slideUp`, `flick` or
  `thumbs`. It is the same drawn hand in every game. When a new player presses Play, it
  shows once more on the real control, until they touch something.
- **One idea for each picture.** Name the one thing to reach and the one danger. What else
  the game has can wait until the player meets it. Honey Hurry leaves out the swarm, the
  bell and golden flowers.
- **Three words or fewer under a picture,** for whoever sits beside the child. More than
  four are refused.
- **`seconds` is for a game about its clock.** `seconds: 5`, 99 at most, draws a stopwatch with a 5
  beside what to get. Leave it out when time is only one of several pressures.
- **`press` is a fourth picture, for one button** that the game is unfair without:
  `press: { pictures: ['flap', 'fox'], words: 'Quack scares foxes' }` draws a push button
  under a finger, then those pictures and a green tick. Four pictures are harder than
  three, so most games do without.
- **Say it as a child would hear it.** "Watch out for saws", not "Mind the saws".
- **`say` is read aloud** by the Listen button, in the voice of the device. Keep it to one
  or two short sentences. A device without a voice has no Listen button.
- **`instructions` stay.** The Words button shows them, for a grown-up.

Play and Resume get a triangle, so nobody has to read their names. Someone who hears the
page with a screen reader gets the words of `instructions`. `npm run check:game` warns
about a game with pictures and no `howTo`, and refuses a `howTo` that can't be drawn. A page of your own gets the same pictures from
[createHowTo](gamespec-reference.md#createhowto), as a menu's `content`.

## Change the game

Edit `scaffold/game.ts` in the source checkout to change the spec, title,
instructions and colors, or its [pictures and sound](#pictures-and-sound). Press Play to begin, and
Pause to stop, start over or turn the sound off. The game [fills the screen](#fill-the-screen).
The renderer reads arena dimensions and displays all snapshot counters.
Rules advance 12 times a second. The renderer draws every display frame and
glides entities between ticks with [interpolate](../src/gamespec/interpolate.ts),
which never changes the simulation.
To stage a different definition without changing the renderer, export
`game` with the same shape from a TypeScript file and run
`npm run scaffold:stage -- /path/to/new-experiment /path/to/game.ts`.
The definition may import the existing examples and GameSpec types from the
source checkout. Staging validates the spec before creating output.

How a thumb plays the game follows from its rules. [Choose the controls](#choose-the-controls)
says which control fits which game, and how to get each one.

For a game of [flicks](../src/gamespec/README.md#15-flicks-launch-bounce-friction-and-edge),
add `flick: { command: 'flick', reach: 7 }` to the definition. It names a command
with a `launch` effect and how far to pull back for full strength. The page then
turns a press, a pull and a release into that command and draws the aim.
[Star Tug](../demos/star-tug/README.md) does this.

For buttons, a live count and a bot, add any of these to the definition.
[Pond](../demos/pond/game.ts) uses them all:

- `tools` puts arcade push buttons on the control panel, by the thumbs. Each gives one of the spec's commands, at
  once or, with `tap`, to what the player taps next. To drop something at the tap,
  give the command to a kind, unseen or a tool, whose `pointer` movement crosses the arena in
  one tick.
- `tally` shows a [live count](gamespec-reference.md#tallyitem) above the game, such as
  each side's size, a goal or the time left, in place of every counter. Five short
  labels fit in one line on a phone.
- `gauge` puts a shiny glass tube over the game for [one counter](gamespec-reference.md#gauge)
  that runs out, such as fuel. While a `flick` is pulled back, the part it
  costs blinks. Star Tug does this.
- `bot` makes a [player](gamespec-reference.md#player) for `?autoplay`. With `?demo` it
  plays until someone touches the game, and then the game starts afresh for them.
- `floor` colors the ground.

For the default definition, check the renderer and game types with
`npx tsc -p scaffold/tsconfig.json`. This configuration resolves
`#game-definition` to `scaffold/game.ts`, matching the default staging alias.

## 3D background

Any game can have a ThreeJS scene behind it, with a camera that directs
itself. It is optional: a game that doesn't ask for it never loads ThreeJS.
Describe the scene as data in a file of its own, and load that file with
`import()`, so the game starts first:

```ts
// backdrop.ts
import { type Look, createBackdrop } from '../../src/gamespec/backdrop.js';

const look: Look = {
    haze: '#0b1030',
    light: '#cdd8ff',
    glows: [{ from: 'hot', color: '#ff8430', reach: 8 }],
    scenery: [
        { shape: 'rock', count: 80, color: '#444a66', size: [1, 4], depth: [6, 20], where: 'anywhere' },
    ],
};
export const open = (canvas: HTMLCanvasElement) => createBackdrop(canvas, { look });

// main.ts
play(spec, {
    canvas,
    ticksPerSecond: 12,
    draw,
    backdrop: import('./backdrop.js').then(({ open }) => open(backdropCanvas)),
});
```

Put `<canvas id="backdrop" aria-hidden="true" hidden></canvas>` first in the
body, then the game, then any HUD:

```css
#backdrop { position: absolute; top: 0; left: 0; width: 100%; height: 100dvh; pointer-events: none; }
#backdrop[hidden] { display: none; }
main { position: relative; }
```

- **Clear the game canvas** with `clearRect`, not a fill, or it covers the
  scene. If the game paints its own floor, use `shown` to paint it only while
  the backdrop is hidden.
- **The camera needs no code.** It follows whoever has `pointer` movement,
  from its kind or a status, leans towards a boss and drops lower, shakes when
  the player is hurt, rises on a win and sinks on a loss. With no player it
  drifts slowly. The boss is the kind with three times the health of any
  other, or name one with `camera: { boss: 'king' }`. The whole scene holds
  still for people who ask for reduced motion.
- **The floor stays put.** The camera moves but never turns, so the arena is
  always exactly under the game's own drawing. What is deeper shifts more. For a
  sense of depth, leave out `ground` or give it `grates`.
- **`glows` ties the scene to the rules.** Name a tag such as `hot`, and
  everything that has it, or catches it from a status, lights the scene. Four
  lights at most shine at once.
- **`build`** adds your own ThreeJS objects when shapes aren't enough.
- **Phones that can't keep up** get a less sharp scene, then none, and the game
  goes on without it. Browsers without a graphics processor never show it, so
  `npm run check:fps` measures the game without its backdrop on such a machine.
  Try a real phone before you hand over a game that has one.

## A whole game in 3D

The rules don't know how a game is drawn, so a scaffold game that a joystick steers can be
shown in 3D. Arenas that loop, taps and flicks don't work in 3D yet, and the build says so. [Sheepdog 3D](../demos/sheepdog-3d/README.md) is the flat game with one more
field, and is the example to copy:

```ts
import { createScene3D } from '../../src/gamespec/scene3d';

export const game: GameDefinition = {
    ...flat,
    scene3d: (canvas, force) => createScene3D(canvas, {
        camera: { follows: 'boat', distance: 24, pitch: 42, ahead: 4 },
        models: {
            boat: { heads: true, bobs: 0.4, shadow: 3, parts: [
                { shape: 'hull', color: '#0f6f73', at: [0, 0, 0.3], size: [3.3, 1.8, 0.8] },
                { shape: 'ball', color: '#f2fff9', at: [0, 0, 1.4], size: 0.8, glows: true },
            ] },
        },
        bursts: flat.bursts,
        setting: (spec) => ({ haze: '#3a3266', light: '#ffd0a0', shade: '#9d93d8' }),
    }, force),
};
```

- **`models` replace `sprites`.** Build each kind from [parts](gamespec-reference.md#part):
  plain shapes with a place, a size and a color, forward, left and up. Parts can spin,
  swing like a wing, stride like a leg or slide like a gust. Keep them at the size of the kind's `radius`.
- **`setting` is the world of a level.** `land` is a function for the height of the
  ground, `water` fills what is under 0, and `props` are trees, rocks and houses. The
  land only shows. Cliffs that stop someone need a solid kind in the rules, from the
  same numbers, as [`createCanyon`](gamespec-reference.md#createcanyon) gives.
- **The camera follows from behind.** With `way` it turns to look down a road or a
  canyon, and the scaffold turns the `pilot`'s stick with it, so sliding up always goes up
  the screen. It rises when land would hide the player. Without `way` it never turns. The sticks of a `pilot`
  and a `gun` turn with it.
- **What is out of sight** needs an arrow at the edge, from `arrows`, or a small
  `radar` with a `width`.
- **`bursts`, sounds, tally and menus** are the flat game's. `trails`, `exhaust`, `layers` and
  `scanner` aren't drawn in 3D. A model has its own `wake` and `shadow`.
- **ThreeJS comes with it.** `new --from sheepdog-3d` adds it to a game in its own folder. In one that
  exists already, run `npm install three` and
  `npm install -D @types/three`.
- **Keep the `sprites`.** A device without a graphics processor plays the flat game, and
  so does the page with `?flat`. A phone that can't keep up gets a less sharp picture.
- **`npm run check:fps` measures the flat game** on a machine without a graphics
  processor. With one, it measures the 3D game. Without one, open the page with `?3d` to look at the 3D one, slowly. Keep to about
  100 draw calls and 60,000 triangles, and try a real phone.

### Fly through the world

Give `createScene3D` a [`flight`](gamespec-reference.md#flightoptions) as well, and the flat arena becomes a
window that flies along a course through the world. The camera can change between `behind`, `side`
and `above`. The rules stay flat and never know. It suits small children, because the flight goes on by
itself. Copy [Stunt Jet](https://github.com/pmark/web-game-dsl/blob/819baaf/demos/stunt-jet/README.md).

- **The arena is the window,** so give it the shape of the screen. The player has `pointer`
  movement. Up on the stick is up on the screen in every view.
- **A thing that stands still in the world moves in the window,** by the flight's `speed`: to the left from the
  side, and down from above. From `behind` it stays at its place in the window.
- **Fly from `behind` with `sights` and `createRail`,** as [the next section](#fly-the-star-fox-way) shows. It is the most exciting view.
  Without sights, a child can't tell from there how far away a star is.
- **From the `side`, only the height counts,** which is easier and less exciting. A `round` of 40 to 60 is a three-quarter view and shows more
  of the world. Keep the flyer at the back of the window, give its `pointer` movement an `axis` of `y`, and use the view's `looks` to keep it in the picture.
- **Let things be seen before they arrive.** They can't start outside the window, so spawn a kind that waits, with
  a `lifetime`, and turns into the real one with a drop on `expire`. Give the waiting kind the same number as `ahead` in
  `things`, and it is drawn that far along the course. For `behind`, `createRail` does this.
- **Take off and land** with a `strip`. The course goes once around, from standing still to standing still. `starts` names the state in which
  it sets off, `rush` makes the takeoff fast, and `wheels` says when parts with [`folds`](gamespec-reference.md#part) fold in and come out.
- **Let the player land it** in a view with a `lift`: the course is on the ground, and the flyer comes down to it in the window. A
  contact with a `speed` tells a soft landing from a crash. Set the limit near the most that the stick gives, or a landing that felt soft is a crash.
- **Break it apart in a crash.** Let the contact turn the flyer into a kind such as `wreck`, name that in `follows` too, and give its
  parts [`flung`](gamespec-reference.md#part). Each flies off once, falls and stays where it lands. The flight's `stops` brings the flight to a halt. Keep
  the burst small and short, so that the pieces can be seen. `flung` works in any 3D game.
- **Leave `swings` ticks empty** when the view changes.
- **Paint it** with `paint: true` in the `setting`: two tones with a hard edge, and brush strokes on the land. Give each part of the land one plain
  color, and `shade` a color of its own. Bursts with `puffs` are round clouds instead of sparks.
- **Stop for as long as the player needs** with `hovers: { states: ['rescue'] }`. The flight slows down when the run enters that state, stands still,
  and flies on when it leaves, so the rules decide how long a stop is. Give the flight a state for each leg, because a timer or spawn with a `state`
  counts from when that state begins. Stay at least `eases` ticks. A view or `wheels` that comes after a stop can't have a fixed tick either:
  write `from: { state: 'landing' }`. [`kit/rescues.ts`](https://github.com/pmark/web-game-dsl/blob/819baaf/demos/stunt-jet/kit/rescues.ts) has the rules of such a stop.
- **Dive into the sea** by laying the course about 5 under the water, so that the window lies across the waves. Give the water `under`, and it can be
  seen through from below. A contact with the water turns the jet into a kind with fins, so there is no button: [`kit/sea.ts`](https://github.com/pmark/web-game-dsl/blob/819baaf/demos/stunt-jet/kit/sea.ts).
- **Give each level a flight of its own** with a function in place of the options: `createScene3D(canvas, (spec) => options, force)`. Every level still
  needs the same kinds, statuses and counters.
- **The world needs a `size`** in its `setting`, which is much larger than the arena. Keep the course
  higher over the land than half the arena's height, except where `thumb` is 0.

### Fly the Star Fox way

The player sees the ship from behind and flies it left, right, up and down, while hoops, rocks or stars come from far away. Three pieces
do it, and any `flight` can switch them on:

- **The camera** of the view `behind` goes along with 0.66 of the ship's way (`rides`), so the ship moves over the screen, and
  leans a little when the ship turns. The ship banks and points its nose by itself.
- **The crosshairs** are `sights: {}`: two bracket frames where the nose points, one near and one far. They change their color and close in while the nose points
  at something with an `ahead` in `things`, so a player sees that it is lined up. Colors, distances and size are options.
- **What comes** is made by [`createRail`](gamespec-reference.md#railplan). A thing waits far away, can be touched for six ticks, and goes past the camera.

```ts
const rail = createRail({
    things: { ring: { radius: 2.5 }, rock: { radius: 2, tags: ['danger'] } },
});
const spec: GameSpec = {
    version: 1,
    arena: { width: 30, height: 42 },
    counters: { rings: 0 },
    kinds: [
        ...rail.kinds,
        { id: 'ship', radius: 1.2, movement: [{ type: 'pointer', speed: 0.6 }] },
    ],
    spawns: [
        { kind: 'ship', tick: 0, at: { x: 15, y: 21 } },
        // At this place in the window at tick 290. It is seen from tick 120.
        rail.put('ring', 290, { x: 9, y: 17 }),
        rail.put('rock', 330, { x: 20, y: 25 }),
    ],
    contacts: [
        {
            first: 'ship',
            second: 'ring',
            effects: [
                { type: 'add', counter: 'rings', amount: 1 },
                { type: 'remove', side: 'second' },
            ],
        },
    ],
    outcomes: [{ result: 'won', when: { type: 'counter', counter: 'rings', comparison: 'at-least', value: 1 } }],
};
const flight: FlightOptions = {
    follows: 'ship',
    speed: 0.42,
    course: { corners: [{ x: 0, y: 90, z: 24 }, { x: 90, y: 0, z: 28 }, { x: 180, y: 90, z: 24 }, { x: 90, y: 180, z: 26 }] },
    views: [{ from: 0, view: 'behind', close: 0.8 }],
    sights: {},
    things: rail.things,
};
```

- **For keys, full speed is the only speed.** An arrow key pushes the stick all the way, so where the player must be gentle, make keys softer in that state with
  `softKeys: { landing: 0.6 }`, as Stunt Jet does. Setting down whoever lets go helps too.
- **Rules name only the short kind,** such as `ring`. Give `ringFar` and `ringPast` the same model as `ring`.
- **Leave the ship time for the way.** At 30 ticks a second, a `speed` of 0.6 is 18 units a second at most. Hoops 60 ticks and 8 to 12 units
  apart suit small children.
- **Let small things lead to large ones.** Three stars on the line between two hoops show the way to the next.
- **A thing that turns into another when touched,** such as a hoop that lights up, needs `litHoop: rail.here` in the flight's `things`.
- **Not here yet:** shots that fly away from the ship. Contacts only know the window, not how far ahead something is.

## Pictures and sound

A game names its pictures and sounds in two tables, next to its spec. Give them
to the scaffold as `sprites` and `sound` in place of `colors`.
[Chain Reaction](https://github.com/pmark/web-game-dsl/blob/819baaf/demos/chain-reaction/art.ts) is a complete example to copy.
The spec stays free of both, so the rules run the same without them.

```ts
const sprites: SpriteTable = {
    pictures: {
        slime: {
            pixels: ['.ggg.', 'gwgwg', 'ggggg'],
            colors: { g: '#36a76e', w: '#fff' },
        },
        flame: { circle: '#ff7a2f88' },
    },
    // Every kind needs a line. Later kinds are drawn on top. null hides one.
    kinds: { slime: { pictures: ['slime'], faces: 'right' }, tally: null },
    // Drawn over whoever has the status.
    statuses: { burning: 'flame' },
};
const sound: SoundTable = {
    sounds: {
        thud: { wave: 'triangle', notes: [240], slide: 0.5, seconds: 0.1 },
        jingle: { wave: 'square', notes: [523, 659, 784], seconds: 0.6, volume: 0.25 },
    },
    cues: [
        { on: 'hurt', who: 'enemy', sound: 'thud' },
        { on: 'won', sound: 'jingle' },
    ],
};
```

- **Name tags in cues**, as in rules. A new kind tagged `enemy` then has every
  sound that names `enemy`.
- **A cue's `on`** is `spawn`, `hurt`, `heal`, `defeat`, `expire`, `remove`,
  `status`, `counter` (it went up), `state`, `won` or `lost`. A lethal hit is a
  `defeat` and not also `hurt`.
- **A sound that answers the steering** has `on: 'turn'`. A sharper turn sounds higher and
  louder, a gentle curve makes no sound, and `rest` keeps it rare. With a `crowd` it gets
  deeper, fuller and more frequent as there are more of them. `createTurns` lists what it
  plays, for a test.
- **Buzzes, engines and hums** are two `sawtooth` tones a few hertz apart, each with a
  `flutter` of about 25 and a `swell`, over a low `triangle`. Honey Hurry's `buzz` is one.
  Phones can't play the lowest tones, and the sawtooth's overtones carry them there.
- **Make assets in code first.** Pixel pictures and tones need no download and
  no license. Shots repeat most, so keep them short, low and near 0.15 in volume, and
  give a gun that fires by itself a `near`, so it is quiet when nothing is
  there.
- **Files work too.** Put one beside the game, `import slime from './slime.png'`
  and use `{ file: slime }`. For a sheet, add a `tile`. Staging packs the file
  into the page. Before you add one, check its license, and record its source and
  license in the game's README. [Kenney](https://kenney.nl/support) packs are
  public domain (CC0). OpenGameArt and Freesound mix licenses, so check each
  file there.
- **Mistakes stop the game at once.** Staging refuses a missing picture, an
  unknown tag or field, a row of the wrong length or a file it can't pack, and
  says where. It can't check that a color's name is spelled right.
- **Test cues without a browser.** `soundsFor(spec, cues, before, after)` lists
  what one tick plays.

- **Smooth art as code.** `svgPicture(width, height, shapes)` makes a picture from
  SVG shapes, for round creatures, soft glows and gradients.

```ts
const game: GameDefinition = {
    scene(g, unit) {
        // Draws the background once for each size, so it costs no frame.
        g.fillStyle = '#ffe3b0';
        g.arc(13 * unit, 19 * unit, 2 * unit, 0, Math.PI * 2);
        g.fill();
    },
    bursts: {
        bursts: {
            shell: { colors: ['#fff3df', '#ffc145'], count: 14, falls: 24, shake: 0.35 },
            points: { colors: ['#fff3df'], says: '+{score}' },
        },
        cues: [
            { on: 'spawn', who: 'splat', burst: 'shell' },
            { on: 'counter', counter: 'score', at: 'nest', burst: 'points' },
        ],
    },
    // ...
};
```

- **Bursts** are sparks, rings, rising words and shakes. They wait for the same
  moments as sounds. Each goes off at whatever the moment came to, or at every
  kind or tag that `at` names. They are only drawn, so they can't change the
  rules. `burstsFor` lists what one tick sets off, for a test.
- **Trails** are lines behind a kind, such as `trails: { rocket: { color: '#d9b8ff', seconds: 1.6 } }`.
  They fade from the far end, also after the thing is gone.

A custom page calls [createSprites](gamespec-reference.md#createsprites) and
[createSounds](gamespec-reference.md#createsounds), and passes `resize` and `ticked` on
from `play`. [scaffold/main.ts](../scaffold/main.ts) shows both, with a button
that turns sound off. Tinderbox draws its own art and uses only `createSounds`.

Phones allow sound only after a tap, which the Start button provides. An iPhone's
silent switch can also mute it. There is no music or looping yet.

### A leader that stands out from its swarm

In a crowd of helpers, people lose the one they steer. Four pieces keep it in sight,
and any game can use each of them. [Honey Hurry](../demos/honey-hurry/game.ts) has all
four.

- **The crowd steps back.** Leave dark outlines and white to the leader. The crowd's own
  colors can still be bright. Its [look](gamespec-reference.md#look) can have `recedes`,
  which makes it paler and a little blurred, and much of it looks dull on a dark ground.
  `sways: 0.6` lets each one hover about its place in its own way, so that the crowd feels
  alive.
- **The leader comes forward.** Give it a `glow`, a light outline and a larger `size`, and
  list it last in `kinds`, so that nothing covers it.
- **It has room.** Let it [carry](gamespec-reference.md#carry) an unseen circle, and let a
  contact of that circle and the crowd `push` the crowd away.
- **What only the leader can do looks that way.** When something needs the leader, show it
  shut until the leader is near: a proximity rule whose `enter` and `leave` turn it into
  another kind with `become`. When the others try alone, set off a burst at the leader.

```ts
kinds: {
    worker: { pictures: ['worker'], size: 1.7, recedes: 0.15, sways: 0.6 },
    queen: { pictures: ['queen'], size: 2.7, glow: '#fff3b8' },
}
```

## Exhaust, explosions and dust

[createSparks](gamespec-reference.md#createsparks) flies hundreds of small
squares for a custom page. They change nothing in the rules, but
[forcesOn](gamespec-reference.md#forceson) reads the rules and lets them feel
what a kind feels. If you add a well or a wind to the spec, the sparks bend in it
too, with nothing more to write.

```ts
const sparks = createSparks({
    dust: { colors: ['#e8b48f99'], size: 0.18, weight: 0.5 },
    fire: { colors: ['#fff4dc', '#f79f6c', '#8a5194'], size: 0.2, weight: 0.6, becomes: 'dust' },
});
const feel = forcesOn(spec, 'lander', ticksPerSecond);
// When something breaks:
sparks.spray({ style: 'fire', at, way: 0, spread: Math.PI, speed: 11, count: 200, seconds: 1.6 });
// In every frame, with the frame that `play` gives. The engine makes 330 a second:
if (burning) sparks.spray({ style: 'fire', at, way, spread: 0.2, speed: 10, count: 330 * frame.seconds, seconds: 2 });
sparks.move(frame.seconds, feel(frame), (x) => groundHeight(x));
sparks.draw(g, from, scale);
```

Pick three to six colors that belong together, from hot to cool. Leave out the
floor in space. [Featherdown](https://github.com/pmark/web-game-dsl/blob/819baaf/demos/featherdown/art.ts) uses all of it.

## Add a HUD or menus with React

Counters, hearts, buttons, upgrade choices and menus can be React components in
a layer over the game. It is optional: only
[`overlay.ts`](../src/gamespec/overlay.ts) imports React, so a game that doesn't
import that file doesn't load it. React adds about 70 KB, compressed, to a page.

```tsx
/** @jsxRuntime automatic */
/** @jsxImportSource react */
import { Menu, mountOverlay, useGame, useGameValue } from '../../src/gamespec/overlay.js';
import { play } from '../../src/gamespec/play.js';

function Hud() {
    const { start } = useGame();
    const { gold, phase } = useGameValue((game) => ({
        gold: game.snapshot().counters.gold,
        phase: game.phase(),
    }));
    if (phase === 'ready' || phase === 'over')
        return (
            <Menu
                title='Gold rush'
                actions={
                    <button type='button' onClick={() => start()}>Play</button>
                }
            />
        );
    return <p className='gold'>{gold} gold</p>;
}

const game = play(spec, { canvas, ticksPerSecond: 12, draw });
mountOverlay(game, document.body, <Hud />);
```

The page also needs [createScreen](#fill-the-screen), which lays it out and has the
Pause button. If the Pause menu is in React too, pass it `paused: false`.
[Cinder Keep](https://github.com/pmark/web-game-dsl/blob/819baaf/demos/cinder-keep/main.ts) does: React's `createPortal`
puts its hearts into the page's `#status` and its buttons into `#tools`, where they turn into
arcade push buttons by themselves.

- **Read small values.** `useGameValue` runs its function after every tick, but
  the component renders only when the answer changes. Return `gold`, not the
  whole snapshot, which changes every tick. Give parts that change at different
  times their own component.
- **Keep movement on the canvas.** Anything that moves every frame, such as a
  health bar over an enemy, belongs in `draw`. React here updates at most once a
  tick.
- **Touches go through** the overlay to the game, except on buttons, links, form
  fields and anything marked `data-touch`. Mark a menu that covers the game. A
  button also works while another finger is steering.
- **Keep rules out.** A button may start, pause or load a run. The spec decides
  everything that happens in it.
- **The page's own state**, such as a run's upgrades, can be read in
  `useGameValue` too. Change it in `ticked` or `changed`, which run first.
  Replace a list instead of adding to it, as in `upgrades = [...upgrades, id]`.
  A list changed in place looks the same to React, so nothing updates.

## Touch

Every game must feel like an app on a phone. Holding a finger down must never
select anything or open a menu. A double tap or a pinch must not zoom, pulling
down must not reload the page, and steering must not scroll it.

[play](../src/gamespec/play.ts) sets this up for its canvas, so a game that uses
`play` or the scaffold needs nothing more. A page with its own loop must call
[touchLikeApp](../src/gamespec/touch.ts) with the element the player touches. A
test fails for any game under `demos/` that does neither. Before handoff, also:

- Hold, double-tap and drag on the game, its buttons and the text around it, on
  a real phone if you can.
- Make buttons at least 44 pixels high, and put them [where the thumbs are](#fill-the-screen).
- Keep keys, focus outlines and labels working. An app has those too.

## Fill the screen

A game fits the device's frame exactly, like an app. Nothing ever scrolls, whether the
phone is upright or on its side. The scaffold does this, so a game that uses it needs
nothing more:

- **The game is as large as it can be.** Its score goes above it or beside it, whichever
  leaves more room for the game.
- **Around it is an arcade cabinet**: a lit sign with the game's name, the score and the game
  on a black screen, and a control panel. The panel is under the game on a phone held upright,
  and on both sides of the game on one on its side.
- **The panel has what the hands need**: the joystick, if the game is steered with one, the
  buttons in `tools` and a small Pause button. The joystick leans with the thumb, which may
  slide anywhere on the page. It is as large as the panel's free space allows, and in the middle
  when the game has no `tools`. The panel never grows for it, because the game needs the height.
- **On a wide screen everything stays next to the game.** The score, the joystick and the buttons
  never go farther than 280 pixels from it, so nothing hides in a corner of a laptop.
- **Keys work too.** Escape and P pause. The space bar presses the button of a game that has just
  one in `tools`. Where there is a mouse, the title and Pause menus say what steers, and buttons
  beside the game name their keys.
- **All other words are in menus**: the title and how to play, Pause, and how a run went. The
  words are on the cabinet's screen and the buttons on its panel.

Every button is an arcade push button from
[cabinet.ts](../src/gamespec/cabinet.ts), and the joystick is in
[joystick.ts](../src/gamespec/joystick.ts). A change there changes every game. A game
only picks its colors, with `cabinet`:

```ts
cabinet: {
    panel: '#7db34a', // The control panel.
    trim: '#22301a', // The case, and the words on the panel. Dark, so they can be read.
    marquee: '#fff4c8', // The lit sign. Light.
    buttons: ['#c8402a', '#ffc91f'], // The first is also the start button, the ball and the name.
},
```

A page of your own gets the same from [createScreen](gamespec-reference.md#createscreen).
Its parts are children of `body`. It also sets the page's viewport, so a phone never zooms:

```html
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover">
<body>
    <div id="status"><div data-row><span id="wave"></span><span id="gold"></span></div></div>
    <div id="stage">
        <canvas id="floor" aria-hidden="true"></canvas>
        <canvas id="arena" aria-label="A road seen from above"></canvas>
    </div>
```

```ts
import { createScreen } from '../../src/gamespec/screen.js';

const joystick = 'gradual'; // Works anywhere on the page, also under the game.
const game = play(spec, { canvas, joystick, ticksPerSecond: 12, draw, changed });
const screen = createScreen({
    title: 'Ember Road',
    cabinet: { panel: '#a8452a', trim: '#1b1720', marquee: '#ffb648' },
    sticks: 1, // Or 0 for a game that is tapped.
    stage: find('stage'),
    shape: spec.arena.width / spec.arena.height,
    status: find('status'),
    keys: 'On a keyboard, 1 to 4 choose a tower.', // For the menus, where there is a mouse.
    togglePause: game.togglePause,
    startOver: begin,
    paused: () => ({ text: 'Tap a pad to build.' }),
});
screen.show({
    title: 'Ember Road',
    text: 'Stop ten waves before they reach the gate.',
    actions: [{ label: 'Start', press: begin }],
});
function changed(phase: Phase) {
    screen.changed(phase); // Shows and hides the Pause button and its menu.
    if (phase === 'over')
        screen.show({ title: 'They got through', actions: [/* ... */], ends: true });
}
```

[Ember Road](https://github.com/pmark/web-game-dsl/blob/819baaf/demos/ember-road/main.ts) is one to copy. What is left to you:

- **Name a button in one word or two.** The name is under the button, so `Resume` fits and
  `Turn soap into a tablet` doesn't. A price goes in a `<small>` after it. Explain a choice in the
  menu's words, not on its button.
- **Say how to play in two or three short sentences.** Long ones get smaller to fit a small
  phone, and few people read them.
- **Let thumbs steer from beside the game**, so they needn't cover it. The
  `joystick` of `play` does. A game that follows the finger needs `surface: document.body`.
- **Put anything longer in a menu of its own**, opened by an action in `paused`, as
  [Tinderbox](../demos/tinderbox/main.ts) does with its list of combinations.
- **Look at 320 by 568, 390 by 664 and 667 by 375 pixels.** The second is what an iPhone's
  browser leaves of its screen.
- **An arena twice as tall as wide, or a little less, fills a phone.** A wide one leaves
  much of an upright screen empty.

## Start over

Every game needs an easy way to start over without losing first. It is in the menu
that Pause opens, one tap away from the game, so no stray thumb can end a good run. The
scaffold has it, and [createScreen](#fill-the-screen) adds it for a page of your own, where
it runs your `startOver`. With [React](#add-a-hud-or-menus-with-react), put it in your own
Pause menu, as Cinder Keep does. A test fails for any game under `demos/` with neither.
What is left to you:

- **Start over means a new run**: the first level, a score of 0 and full lives. Where
  each table or battle stands alone, start only that one over.
- **Keep what was earned.** Best scores, unlocks and what `keeps` names stay, and a record set in the run
  that was given up still counts.
- **Stop timers**, such as one that would start the next level.

## Frame rate

A game must move at the display's frame rate, normally 60 frames per second.
Under 50 is a defect. Measure it before handing a game over, and report the
number:

```sh
npm run check:fps                       # every demo and the scaffold
npm run check:fps -- /path/to/index.html   # a staged experiment
```

The check presses the first button and steers. If nothing moves until the player
does more, such as building a tower, it opens the page with `?autoplay` instead,
so give such a game a bot.

The check plays each game in Chrome at phone size with the CPU slowed four
times. It counts frames in which the drawn shapes changed, so a page that
redraws the same picture between slow ticks still fails. In WebGL it
counts only frames that send new shapes to the graphics processor, as
[Undertow](https://github.com/pmark/web-game-dsl/blob/819baaf/demos/undertow/README.md) does. Set `CHROME_PATH` to use another Chrome or Chromium. A desktop result
doesn't replace trying a real phone.

### Buttons in line

`npm run check:fps` also looks at each game's arcade buttons, on eight screen sizes:
at the start, while playing and in the Pause menu. It fails when two buttons of a row
are not on one line, or when a button or its name is cut off. It also tries longer
names than the game has, and six buttons in each menu, so a new name or button can't
bring the fault back. Still, give a menu four buttons at most if you can. What only a developer
needs belongs one menu deeper, as Kitchen Sink's event log does.

The cabinet keeps the line by itself: a name grows downwards, and the ring above
it stays where it is. A row that is too long gets narrower. Don't give a push button a layout, height or margin of its own.

### Keep it smooth

The scaffold already follows these rules. Keep to them in a custom page:

- Step rules on a fixed tick and draw from one `requestAnimationFrame` loop.
  [play](../src/gamespec/play.ts) does this, with steering, pausing and a canvas
  that fits the screen. Tinderbox and Kitchen Sink show how to use it.
  Never draw only when the rules tick, or from `setInterval`.
- Glide between ticks with [interpolate](../src/gamespec/interpolate.ts). Don't
  raise the tick rate to hide choppy drawing, because that changes the rules.
- Cap how much time one frame can catch up on, so a hidden tab doesn't race
  ahead when it returns.
- Update text once per tick, not once per frame. Read element sizes on input or
  resize, not while drawing.
- Draw layers that don't move once and reuse them. Avoid `shadowBlur`, filters
  and new gradients in every frame, and cap a canvas's pixel ratio at 2.
- Stop the loop when nothing can move.
