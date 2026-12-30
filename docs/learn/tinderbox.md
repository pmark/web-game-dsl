# How to make a game like Tinderbox

> Powers that combine in ways nobody wrote down. Seven powers make 128 combinations, and not one of them has a rule of its own. Each power only adds its own few lines. They meet through words that they share, such as hot and flammable.

- Play it: https://pmark.github.io/web-game-dsl/tinderbox/
- The same lesson as a page, where each step can be played: https://pmark.github.io/web-game-dsl/learn/tinderbox/
- Source: https://github.com/pmark/web-game-dsl/tree/main/demos/tinderbox
- It runs at 12 ticks a second. Speeds are arena units per tick, and durations are ticks.

Each step runs by itself. The code is taken from the finished game, and after the last step you have all of its rules.

- An entry under `// Changed: …` takes the place of the one that it names. Every other entry is new.
- Counters and states are added to the ones that are there.
- Long lists of spawns are cut short. The files below have them all, and the order of the rules.

## Build it step by step

### 1. A hero who shoots by itself

The hero’s emitter aims at the nearest enemy, so your thumb only has to move. A slime that is defeated drops two small ones. Being hurt is a proximity rule, which works once per touch. A contact would drain the hero’s health in every tick.

```ts
arena: { width: 18, height: 26 },
counters: { defeated: 0, fallen: 0 },
limits: { entities: 160, chain: 8 },
kinds: [
    {
        id: 'hero',
        radius: 0.8,
        health: 12,
        tags: ['friend', 'creature'],
        movement: [{ type: 'pointer', speed: 0.45 }],
        emitter: {
            kind: 'bolt',
            cooldown: 7,
            aim: { target: 'enemy', range: 8, speed: 0.9 },
        },
        drops: [{ on: 'defeat', counter: 'fallen', amount: 1 }],
    },
    { id: 'bolt', radius: 0.35, lifetime: 11 },
    {
        id: 'slime',
        radius: 0.95,
        health: 3,
        tags: ['enemy', 'creature', 'flammable'],
        movement: [
            {
                type: 'seek',
                target: 'friend',
                range: 40,
                speed: 0.12,
            },
        ],
        drops: [
            {
                on: 'defeat',
                kind: 'slimelet',
                offset: { x: -1, y: 0 },
            },
            {
                on: 'defeat',
                kind: 'slimelet',
                offset: { x: 1, y: 0 },
            },
        ],
    },
    {
        id: 'slimelet',
        radius: 0.6,
        health: 1,
        tags: ['enemy', 'creature', 'flammable'],
        movement: [
            {
                type: 'seek',
                target: 'friend',
                range: 40,
                speed: 0.17,
            },
        ],
        drops: [{ on: 'defeat', counter: 'defeated', amount: 1 }],
    },
],
spawns: [
    { kind: 'hero', tick: 0, at: { x: 9, y: 14 } },
    { kind: 'slime', tick: 6, at: { x: 16.8, y: 13 } },
    { kind: 'slime', tick: 50, at: { x: 10.224, y: 1.2 } },
    // and 22 more of slime
],
contacts: [
    {
        first: 'bolt',
        second: 'enemy',
        effects: [
            { type: 'remove', side: 'first' },
            { type: 'damage', side: 'second', amount: 1 },
        ],
    },
],
proximity: [
    {
        first: 'slime',
        second: 'friend',
        range: 1.6,
        enter: [{ type: 'damage', side: 'second', amount: 1 }],
    },
    {
        first: 'slimelet',
        second: 'friend',
        range: 1.3,
        enter: [{ type: 'damage', side: 'second', amount: 1 }],
    },
],
outcomes: [
    {
        result: 'lost',
        when: {
            type: 'counter',
            counter: 'fallen',
            comparison: 'at-least',
            value: 1,
        },
    },
    {
        result: 'won',
        when: {
            type: 'counter',
            counter: 'defeated',
            comparison: 'at-least',
            value: 45,
        },
    },
],
```

Look: Drag to move. Everything comes to you.

### 2. One rule for all fire

Whatever is hot sets whatever is flammable on fire, and what burns is hot itself. So fire spreads. The rule names no enemy. Moths fly to anything hot, and are flammable. Beetles have no such tag, so fire can’t hurt them.

```ts
statuses: [
    {
        id: 'burning',
        duration: 30,
        tags: ['hot'],
        damage: { amount: 1, every: 10 },
    },
],
kinds: [
    {
        id: 'moth',
        radius: 0.7,
        health: 2,
        tags: ['enemy', 'creature', 'flammable'],
        movement: [
            {
                type: 'seek',
                target: 'hot',
                range: 6,
                speed: 0.18,
            },
            {
                type: 'seek',
                target: 'friend',
                range: 40,
                speed: 0.18,
            },
        ],
        drops: [{ on: 'defeat', counter: 'defeated', amount: 1 }],
    },
    {
        id: 'beetle',
        radius: 1.1,
        health: 8,
        tags: ['enemy', 'creature'],
        movement: [
            {
                type: 'seek',
                target: 'friend',
                range: 40,
                speed: 0.1,
            },
        ],
        drops: [{ on: 'defeat', counter: 'defeated', amount: 1 }],
    },
    { id: 'brazier', radius: 0.9, tags: ['hot'] },
],
spawns: [
    { kind: 'brazier', tick: 0, at: { x: 14.2, y: 7 } },
    { kind: 'moth', tick: 28, at: { x: 1.2, y: 22.457 } },
    {
        kind: 'beetle',
        tick: 72,
        at: { x: 16.8, y: 24.11 },
    },
    { kind: 'moth', tick: 116, at: { x: 16.8, y: 5.486 } },
    {
        kind: 'beetle',
        tick: 160,
        at: { x: 2.547, y: 1.2 },
    },
    // and 10 more of moth
    // and 9 more of beetle
],
contacts: [
    {
        first: 'hot',
        second: 'flammable',
        effects: [
            {
                type: 'apply',
                side: 'second',
                status: 'burning',
            },
        ],
    },
],
proximity: [
    {
        first: 'moth',
        second: 'friend',
        range: 1.4,
        enter: [{ type: 'damage', side: 'second', amount: 1 }],
    },
    {
        first: 'beetle',
        second: 'friend',
        range: 1.8,
        enter: [{ type: 'damage', side: 'second', amount: 1 }],
    },
],
```

Look: Lead a slime past the brazier on the right.

### 3. Oil and water

Oil makes any creature oily for a second, and oily things are flammable. Now a beetle can burn after all. Water puts fire out and washes oil off, because its status clears the other two.

```ts
statuses: [
    {
        id: 'oily',
        duration: 12,
        tags: ['flammable'],
        speed: 0.75,
    },
    {
        id: 'wet',
        duration: 12,
        clears: ['burning', 'oily'],
    },
],
kinds: [
    { id: 'pool', radius: 1.7 },
    {
        id: 'barrel',
        radius: 0.8,
        health: 2,
        tags: ['flammable'],
        drops: [
            { on: 'defeat', kind: 'oil' },
            {
                on: 'defeat',
                kind: 'oil',
                offset: { x: -1.6, y: 0.6 },
            },
            {
                on: 'defeat',
                kind: 'oil',
                offset: { x: 1.6, y: 0.6 },
            },
            {
                on: 'defeat',
                kind: 'oil',
                offset: { x: 0, y: -1.6 },
            },
        ],
    },
    {
        id: 'oil',
        radius: 1.1,
        health: 3,
        lifetime: 150,
        tags: ['flammable'],
    },
],
spawns: [
    { kind: 'pool', tick: 0, at: { x: 3.4, y: 21.5 } },
    { kind: 'barrel', tick: 0, at: { x: 4.2, y: 6.2 } },
    { kind: 'barrel', tick: 0, at: { x: 13.6, y: 19.6 } },
],
contacts: [
    {
        first: 'oil',
        second: 'creature',
        effects: [
            {
                type: 'apply',
                side: 'second',
                status: 'oily',
            },
        ],
    },
    {
        first: 'pool',
        second: 'creature',
        effects: [{ type: 'apply', side: 'second', status: 'wet' }],
    },
    {
        first: 'bolt',
        second: 'barrel',
        effects: [
            { type: 'remove', side: 'first' },
            { type: 'damage', side: 'second', amount: 1 },
        ],
    },
],
```

Look: Shoot a barrel when a beetle is near it, and bring some fire.

### 4. A power: oil shots

This is all that the first power is: a puddle where a shot lands, whether it hits or not. The fire rule and the oil rule do the rest. That goes for you too, because the hero is also a creature.

From demos/tinderbox/game.ts:

```ts
oil: {
    name: 'Oil shots',
    about: 'Shots leave slippery puddles.',
    boltDrops: [
        { on: 'remove', kind: 'oil' },
        { on: 'expire', kind: 'oil' },
    ],
},
```

```ts
kinds: [
    // Changed: bolt
    {
        id: 'bolt',
        radius: 0.35,
        lifetime: 11,
        drops: [
            { on: 'remove', kind: 'oil' },
            { on: 'expire', kind: 'oil' },
        ],
    },
],
```

Look: Shots leave puddles. Don’t stand in one near a flame.

### 5. A power: a fireball

The hero carries it, and it circles. It is hot, so it lights slimes, moths and your own oil, and draws the moths. No rule says any of that.

From demos/tinderbox/game.ts:

```ts
fireball: {
    name: 'Fireball',
    about: 'Circles you. Lights anything flammable.',
    carries: [{ kind: 'fireball' }],
},
```

```ts
kinds: [
    // Changed: hero
    {
        id: 'hero',
        radius: 0.8,
        health: 12,
        tags: ['friend', 'creature'],
        movement: [{ type: 'pointer', speed: 0.45 }],
        carries: [{ kind: 'fireball' }],
        emitter: {
            kind: 'bolt',
            cooldown: 7,
            aim: { target: 'enemy', range: 8, speed: 0.9 },
        },
        drops: [{ on: 'defeat', counter: 'fallen', amount: 1 }],
    },
    {
        id: 'fireball',
        radius: 0.6,
        tags: ['hot'],
        movement: [{ type: 'orbit', distance: 2.6, period: 40 }],
    },
],
```

Look: Oil and a fireball at once are as risky as they sound.

### 6. A power: a fox

A companion is an ordinary thing that the hero carries. Its movements are a list, tried from the top: catch up, go for an enemy near the hero, or heel. The slimes seek any friend, so it also draws them away from you.

From demos/tinderbox/game.ts:

```ts
fox: {
    name: 'Fox',
    about: 'Guards you, bites, and comes back.',
    carries: [{ kind: 'fox', return: 96 }],
    kinds: [
        {
            id: 'fox',
            radius: 0.7,
            health: 5,
            tags: ['friend', 'creature'],
            // Stay close, then go for whatever nears the hero, then heel.
            movement: [
                { type: 'follow', distance: 5, speed: 0.6 },
                {
                    type: 'seek',
                    target: 'enemy',
                    range: 5,
                    speed: 0.4,
                    around: 'owner',
                },
                { type: 'follow', distance: 1.7, speed: 0.5 },
            ],
            emitter: {
                kind: 'bite',
                cooldown: 7,
                aim: { target: 'enemy', range: 2, speed: 0.5 },
            },
        },
        { id: 'bite', radius: 0.5, lifetime: 3 },
    ],
    contacts: [
        {
            first: 'bite',
            second: 'enemy',
            effects: [
                { type: 'remove', side: 'first' },
                { type: 'damage', side: 'second', amount: 1 },
            ],
        },
    ],
},
fireball: {
```

```ts
kinds: [
    // Changed: hero
    {
        id: 'hero',
        radius: 0.8,
        health: 12,
        tags: ['friend', 'creature'],
        movement: [{ type: 'pointer', speed: 0.45 }],
        carries: [
            { kind: 'fox', return: 96 },
            { kind: 'fireball' },
        ],
        emitter: {
            kind: 'bolt',
            cooldown: 7,
            aim: { target: 'enemy', range: 8, speed: 0.9 },
        },
        drops: [{ on: 'defeat', counter: 'fallen', amount: 1 }],
    },
    {
        id: 'fox',
        radius: 0.7,
        health: 5,
        tags: ['friend', 'creature'],
        movement: [
            { type: 'follow', distance: 5, speed: 0.6 },
            {
                type: 'seek',
                target: 'enemy',
                range: 5,
                speed: 0.4,
                around: 'owner',
            },
            { type: 'follow', distance: 1.7, speed: 0.5 },
        ],
        emitter: {
            kind: 'bite',
            cooldown: 7,
            aim: { target: 'enemy', range: 2, speed: 0.5 },
        },
    },
    { id: 'bite', radius: 0.5, lifetime: 3 },
],
contacts: [
    {
        first: 'bite',
        second: 'enemy',
        effects: [
            { type: 'remove', side: 'first' },
            { type: 'damage', side: 'second', amount: 1 },
        ],
    },
],
```

Look: It comes back after eight seconds if it is beaten.

### 7. Power-ups that anyone can take

A power-up applies a status to whoever touches it, and the status carries fireballs or shoots. The rules say creature and not hero, so a beetle can take the flame. The blast waits here for a power that isn’t switched on.

```ts
statuses: [
    // Changed: burning
    {
        id: 'burning',
        duration: 30,
        tags: ['hot'],
        damage: { amount: 1, every: 10 },
        clears: ['chilled'],
    },
    {
        id: 'chilled',
        duration: 60,
        speed: 0.3,
        clears: ['burning'],
    },
    {
        id: 'flaming',
        duration: 144,
        carries: [{ kind: 'fireball', count: 2 }],
    },
    {
        id: 'frosty',
        duration: 144,
        carries: [{ kind: 'iceball', count: 2 }],
    },
    {
        id: 'rapid',
        duration: 144,
        emitter: {
            kind: 'bolt',
            cooldown: 5,
            aim: { target: 'enemy', range: 8, speed: 0.9 },
        },
    },
    {
        id: 'spitting',
        duration: 144,
        emitter: {
            kind: 'spit',
            cooldown: 20,
            aim: { target: 'friend', range: 9, speed: 0.35 },
        },
    },
    {
        id: 'scared',
        duration: 48,
        movement: [
            {
                type: 'flee',
                target: 'friend',
                range: 40,
                speed: 0.2,
            },
        ],
    },
],
kinds: [
    {
        id: 'blast',
        radius: 2.2,
        lifetime: 2,
        tags: ['hot'],
    },
    {
        id: 'iceball',
        radius: 0.6,
        tags: ['cold'],
        movement: [{ type: 'orbit', distance: 3.6, period: -52 }],
    },
    { id: 'flameCharm', radius: 0.8, lifetime: 168 },
    { id: 'star', radius: 0.8, lifetime: 168 },
    { id: 'frostCharm', radius: 0.8, lifetime: 168 },
    { id: 'bell', radius: 0.8, lifetime: 168 },
    { id: 'spit', radius: 0.4, lifetime: 30 },
    { id: 'toll', radius: 7, lifetime: 2 },
],
spawns: [
    { kind: 'flameCharm', tick: 60, at: { x: 9, y: 7 } },
    { kind: 'star', tick: 180, at: { x: 14.5, y: 13 } },
    { kind: 'frostCharm', tick: 300, at: { x: 4, y: 13 } },
    { kind: 'bell', tick: 420, at: { x: 9, y: 20 } },
    { kind: 'flameCharm', tick: 540, at: { x: 5, y: 10 } },
    { kind: 'star', tick: 660, at: { x: 13, y: 16 } },
    { kind: 'frostCharm', tick: 780, at: { x: 9, y: 4 } },
    { kind: 'bell', tick: 900, at: { x: 8, y: 17 } },
],
contacts: [
    {
        first: 'blast',
        second: 'creature',
        effects: [{ type: 'damage', side: 'second', amount: 2 }],
    },
    {
        first: 'cold',
        second: 'creature',
        effects: [
            {
                type: 'apply',
                side: 'second',
                status: 'chilled',
            },
        ],
    },
    {
        first: 'flameCharm',
        second: 'creature',
        effects: [
            { type: 'remove', side: 'first' },
            {
                type: 'apply',
                side: 'second',
                status: 'flaming',
            },
        ],
    },
    {
        first: 'frostCharm',
        second: 'creature',
        effects: [
            { type: 'remove', side: 'first' },
            {
                type: 'apply',
                side: 'second',
                status: 'frosty',
            },
        ],
    },
    {
        first: 'star',
        second: 'friend',
        effects: [
            { type: 'remove', side: 'first' },
            {
                type: 'apply',
                side: 'second',
                status: 'rapid',
            },
        ],
    },
    {
        first: 'star',
        second: 'enemy',
        effects: [
            { type: 'remove', side: 'first' },
            {
                type: 'apply',
                side: 'second',
                status: 'spitting',
            },
        ],
    },
    {
        first: 'bell',
        second: 'creature',
        effects: [
            { type: 'spawn', side: 'first', kind: 'toll' },
            { type: 'remove', side: 'first' },
        ],
    },
    {
        first: 'toll',
        second: 'enemy',
        effects: [
            {
                type: 'apply',
                side: 'second',
                status: 'scared',
            },
        ],
    },
    {
        first: 'spit',
        second: 'friend',
        effects: [
            { type: 'remove', side: 'first' },
            { type: 'damage', side: 'second', amount: 1 },
        ],
    },
],
outcomes: [
    {
        result: 'lost',
        when: { type: 'tick', atLeast: 1080 },
    },
],
```

Look: This is the whole game, with the powers it opens with.

## Make it your own

Each of these is one change to the finished game.

### Add ember shots

One tag on the shots. With oil, every puddle that a shot leaves can burn at once.

```ts
kinds: [
    // Changed: bolt
    {
        id: 'bolt',
        radius: 0.35,
        lifetime: 11,
        tags: ['hot'],
        drops: [
            { on: 'remove', kind: 'oil' },
            { on: 'expire', kind: 'oil' },
        ],
    },
],
```

### Add volatile fire

Whatever burns away explodes, and the blast is hot. Oil burns away. Good luck.

```ts
statuses: [
    // Changed: burning
    {
        id: 'burning',
        duration: 30,
        tags: ['hot'],
        damage: { amount: 1, every: 10 },
        clears: ['chilled'],
        drops: [{ on: 'defeat', kind: 'blast' }],
    },
],
```

### Add frost shots

Shots chill, and cold puts out fire. It spoils your own fireball, which is worth knowing.

```ts
contacts: [
    // Changed: bolt and enemy
    {
        first: 'bolt',
        second: 'enemy',
        effects: [
            { type: 'remove', side: 'first' },
            { type: 'damage', side: 'second', amount: 1 },
            {
                type: 'apply',
                side: 'second',
                status: 'chilled',
            },
        ],
    },
],
```

## The same idea in other games

- Spells in a wizard school: wet, frozen, charged and brittle
- A kitchen where salt, heat and water act on every ingredient
- A garden where pollen, wind and sleepy bees meet

## Its files

- [game.ts](https://raw.githubusercontent.com/pmark/web-game-dsl/main/demos/tinderbox/game.ts): All the rules. `powers` has one short entry for each power
- [discoveries.ts](https://raw.githubusercontent.com/pmark/web-game-dsl/main/demos/tinderbox/discoveries.ts): Notices which combinations have happened
- [scene.ts](https://raw.githubusercontent.com/pmark/web-game-dsl/main/demos/tinderbox/scene.ts): Draws the room
- [bot.ts](https://raw.githubusercontent.com/pmark/web-game-dsl/main/demos/tinderbox/bot.ts): A player that isn’t told which powers it has
- [tinderbox.test.ts](https://raw.githubusercontent.com/pmark/web-game-dsl/main/demos/tinderbox/tinderbox.test.ts): What the combinations must do

## Start your own

Its page is made by hand, so `--from tinderbox` isn't possible. Start from `honey-hurry`, and bring over the rules that you want:

```sh
git clone https://github.com/pmark/web-game-dsl.git
cd web-game-dsl
npm ci
npm run new -- ../my-game --from honey-hurry
cd ../my-game
npm install
npm run dev
```

https://pmark.github.io/web-game-dsl/llms.txt has the whole path, with what to check before you hand a game over.
