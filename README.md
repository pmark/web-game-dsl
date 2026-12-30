# Web Game DSL

[![Web Game DSL, in colored bricks under a row of game screens](site/home.jpg)](https://pmark.github.io/web-game-dsl/)

Describe a game as a short list of rules. The engine plays it, on a phone or a
computer.

**[Homepage](https://pmark.github.io/web-game-dsl/)** ·
**[Use your coding agent](https://pmark.github.io/web-game-dsl/agents/)** ·
**[Learn from eight games](https://pmark.github.io/web-game-dsl/#games)** ·
**[Guide](docs/gamespec-authoring.md)** ·
**[Reference](docs/gamespec-reference.md)** ·
**[Trigger recipes](docs/gamespec-triggers.md)**

The rules are plain data, called a GameSpec. The engine moves things, finds hits,
runs waves and decides who won. Each new enemy, power or item is a few more lines,
and rules that share a tag combine without a rule for the pair.

This is a work in progress. It isn't on npm yet, so a game uses a copy of this
repository that sits beside it.

## Start with a coding agent

Give your agent this. Change the middle to the game you want.

> Read https://pmark.github.io/web-game-dsl/llms.txt and follow it to set up Web Game DSL. Then make a game where I herd fireflies into a jar while bats try to eat them. Start from the closest example, and check its frame rate before you show me.

[llms.txt](llms.txt) tells the agent how to set up, where the guides are and which
examples it can copy. First it opens a finished game that plays itself, and changes it
while you watch. Then it makes yours, in its own folder.
[Ask for a game](https://pmark.github.io/web-game-dsl/agents/) has the whole path, from
that prompt to a game you can share.

These help it get a game right:

- **Mistakes explain themselves.** Write `'coins'` for `'coin'` and the engine says:
  `Invalid GameSpec at contacts[0].second: expected a declared kind or tag (hero or coin), but got "coins"`
- **Options can be looked up.** The [reference](docs/gamespec-reference.md#find-a-feature-by-idea)
  finds them by game idea. It is generated from the engine's code, and a test fails
  when it is out of date.
- **Runs repeat exactly.** The same rules and input always give the same run.
- **Bots play first.** `npm run trials` counts a game's wins, losses and runs that
  never end.
- **Broken games are refused.** `npm run check:game` plays a game with its bots and with
  simple habits, and fails it when it can't be lost, when a habit wins as often as
  thinking, or when danger comes unseen.
- **Slow games are caught.** `npm run check:fps` measures each game on a slowed-down
  processor.

## Make a game yourself

You need Git and Node.js 20 or newer.

```sh
git clone https://github.com/pmark/web-game-dsl.git
cd web-game-dsl
npm ci
npm run new -- ../my-game --from honey-hurry
cd ../my-game
npm install
npm run dev
```

Your browser opens [Honey Hurry](demos/honey-hurry/README.md), which plays itself
until you touch it. Change a file and the game changes when you save.

`npm run build` makes `dist/index.html`, one file that needs no server, to send to anyone.

To begin with less, leave out `--from honey-hurry`. The whole game is then this
`game.ts`:

```ts
import type { GameDefinition } from 'web-game-dsl';

export const game: GameDefinition = {
    title: 'Fox and Fire',
    instructions: 'Slide your thumb to walk. Touch all five coins.',
    ticksPerSecond: 20,
    colors: {
        hero: '#4f7cc4',
        coin: '#ffc83d',
        slime: '#7ac74f',
        torch: '#f0531d',
        fox: '#f08a3c',
    },
    spec: {
        version: 1,
        arena: { width: 24, height: 24 },
        counters: { coins: 0 },
        kinds: [
            {
                id: 'hero',
                radius: 1,
                movement: [{ type: 'pointer', speed: 0.35 }],
            },
            { id: 'coin', radius: 0.7 },
        ],
        spawns: [
            { kind: 'hero', tick: 0, at: { x: 12, y: 12 } },
            { kind: 'coin', tick: 0, at: { x: 4, y: 5 } },
            { kind: 'coin', tick: 0, at: { x: 20, y: 5 } },
            { kind: 'coin', tick: 0, at: { x: 21, y: 13 } },
            { kind: 'coin', tick: 0, at: { x: 18, y: 21 } },
            { kind: 'coin', tick: 0, at: { x: 4, y: 20 } },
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
                when: {
                    type: 'counter',
                    counter: 'coins',
                    comparison: 'at-least',
                    value: 5,
                },
            },
        ],
    },
};
```

The starter page draws plain discs in those colors.
[Pictures and sound](docs/gamespec-authoring.md#pictures-and-sound) are data too.

## Add to it

Add each of these to the end of the `spec` lists with the same names. You can play
every step on the [homepage](https://pmark.github.io/web-game-dsl/).

<details>
<summary>Four slimes that chase the hero, and a way to lose</summary>

```ts
kinds: [
    {
        id: 'slime',
        radius: 0.9,
        health: 2,
        tags: ['flammable'],
        movement: [
            {
                type: 'seek',
                target: 'hero',
                range: 40,
                speed: 0.1,
            },
        ],
    },
],
spawns: [
    { kind: 'slime', tick: 30, at: { x: 1, y: 1 } },
    { kind: 'slime', tick: 70, at: { x: 23, y: 1 } },
    { kind: 'slime', tick: 110, at: { x: 1, y: 23 } },
    { kind: 'slime', tick: 150, at: { x: 23, y: 23 } },
],
contacts: [
    {
        first: 'slime',
        second: 'hero',
        effects: [{ type: 'remove', side: 'second' }],
    },
],
outcomes: [
    {
        result: 'lost',
        when: {
            type: 'count',
            of: 'hero',
            comparison: 'at-most',
            value: 0,
        },
    },
],
```

</details>

**Fire that spreads.** Hot things light flammable ones, and whatever burns is hot too.
So a burning slime lights the next.

```ts
statuses: [
    {
        id: 'burning',
        duration: 80,
        tags: ['hot'],
        damage: { amount: 1, every: 20 },
    },
],
kinds: [{ id: 'torch', radius: 1, tags: ['hot'] }],
spawns: [
    { kind: 'torch', tick: 0, at: { x: 8, y: 8 } },
    { kind: 'torch', tick: 0, at: { x: 16, y: 17 } },
],
contacts: [
    {
        first: 'hot',
        second: 'flammable',
        effects: [{ type: 'apply', side: 'second', status: 'burning' }],
    },
],
```

**A fox that follows you.** No rule is about foxes and fire, but the fox is flammable.
Walk it past a torch and it carries the fire to the slimes.

```ts
kinds: [
    {
        id: 'fox',
        radius: 0.8,
        tags: ['flammable'],
        movement: [
            {
                type: 'seek',
                target: 'slime',
                range: 7,
                speed: 0.3,
                around: 'owner',
            },
            { type: 'follow', distance: 2, speed: 0.4 },
        ],
    },
],
spawns: [{ kind: 'fox', tick: 0, at: { x: 12, y: 7 } }],
contacts: [
    {
        first: 'hero',
        second: 'fox',
        effects: [{ type: 'join', side: 'second' }],
    },
],
```

## Learn from the games

Each game in [`demos/`](demos) is a case study: it is here to show one thing. Its lesson builds
it step by step, with the real rules, and you can play every step on the page. Agents can read
the same lesson as plain text.

| Lesson | What it shows |
| --- | --- |
| [Honey Hurry](https://pmark.github.io/web-game-dsl/learn/honey-hurry/) | A whole game in one short file of rules |
| [Tinderbox](https://pmark.github.io/web-game-dsl/learn/tinderbox/) | Seven powers that combine in ways nobody wrote down |
| [Pond](https://pmark.github.io/web-game-dsl/learn/pond/) | A world that runs itself |
| [Sheepdog](https://pmark.github.io/web-game-dsl/learn/sheepdog/) | Animals with minds of their own |
| [Sheepdog 3D](https://pmark.github.io/web-game-dsl/learn/sheepdog-3d/) | The same rules, drawn in 3D |
| [Star Tug](https://pmark.github.io/web-game-dsl/learn/star-tug/) | A whole game played with one gesture |
| [Map Sketch](https://pmark.github.io/web-game-dsl/learn/map-sketch/) | A map typed as text, that anyone can change |
| [Kitchen Sink](https://pmark.github.io/web-game-dsl/learn/kitchen-sink/) | Every option of the engine, working in one game |

Each folder in `demos/` also has a README with its rules in short. Copy one into its own folder to start from it: `npm run new -- ../my-game --from sheepdog`.
`node bin/web-game-dsl.mjs examples` lists those that can be copied.

The guide has [a table of what each one is good for](docs/gamespec-authoring.md#examples-to-copy),
and [what the engine can't do yet](docs/gamespec-authoring.md#what-gamespec-cant-do-yet).

## Work on the engine

`check:fps` and `site:build` play the games in Chrome. If yours isn't in the usual
place, put its path in `CHROME_PATH`.

| Command | What it does |
| --- | --- |
| `npm test` | Runs the tests |
| `npm run check:fps` | Plays every game and measures its frame rate |
| `npm run check:game -- sheepdog` | Plays a game with bots and refuses it if it is broken |
| `npm run trials -- sheepdog 40` | Plays a game 40 times with each of its bots |
| `npm run docs:reference` | Rewrites the reference from the comments in the code |
| `npm run site:build -- /tmp/site` | Builds the whole site into a new folder |

The engine is in [`src/gamespec`](src/gamespec/README.md), which explains the order
things happen in. [Add an option to the engine](docs/gamespec-authoring.md#add-an-option-to-the-engine)
lists the steps for a change. Send it as a pull request to `main`.

The first version of this project, from 2024, used JSX and Phaser. It is kept in
[`src/deprecated`](src/deprecated/README.md), and nothing here builds on it.

## License

[MIT](LICENSE)
