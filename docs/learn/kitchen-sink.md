# How to make a game like Kitchen Sink

> Every option of the engine, working in one game. This is the biggest one, and the place to look something up. It uses every option there is, and a test fails if one is missing. Take it chapter by chapter, and copy the part you need.

- Play it: https://pmark.github.io/web-game-dsl/kitchen-sink/
- The same lesson as a page, where each step can be played: https://pmark.github.io/web-game-dsl/learn/kitchen-sink/
- Source: https://github.com/pmark/web-game-dsl/tree/main/demos/kitchen-sink
- It runs at 12 ticks a second. Speeds are arena units per tick, and durations are ticks.

Each step runs by itself. The code is taken from the finished game, and after the last step you have all of its rules.

- An entry under `// Changed: …` takes the place of the one that it names. Every other entry is new.
- Counters and states are added to the ones that are there.
- Long lists of spawns are cut short. The files below have them all, and the order of the rules.

## Build it step by step

### 1. A sponge that shoots bubbles

The tap drips grease that comes for you. The sponge has an emitter that aims at the nearest grease. Grease hurts, and slows you with a status that lasts a second. A sponge that is worn out leaves a rag, a counter notices, and the game goes to a state that loses.

```ts
arena: { width: 18, height: 26 },
seed: 1,
counters: { fallen: 0 },
states: ['scrub', 'worn'],
limits: { entities: 100, chain: 48 },
statuses: [
    { id: 'greased', duration: 12, speed: 0.8 },
],
kinds: [
    {
        id: 'sponge',
        radius: 0.9,
        health: 8,
        movement: [{ type: 'pointer', speed: 0.55, route: true }],
        emitter: {
            kind: 'bubble',
            cooldown: 7,
            aim: {
                target: 'grease',
                range: 8,
                speed: 0.9,
                select: 'nearest',
            },
        },
        drops: [
            { on: 'defeat', kind: 'rag' },
            { on: 'defeat', counter: 'fallen', amount: 1 },
        ],
    },
    { id: 'bubble', radius: 0.35, lifetime: 14 },
    {
        id: 'grease',
        radius: 0.9,
        health: 2,
        tags: ['greasy'],
        movement: [
            {
                type: 'seek',
                target: 'sponge',
                range: 40,
                speed: 0.12,
            },
        ],
    },
    {
        id: 'tap',
        radius: 0.9,
        emitter: { kind: 'grease', cooldown: 96 },
    },
    { id: 'rag', radius: 0.9 },
],
spawns: [
    { kind: 'tap', tick: 0, at: { x: 9, y: 1.6 } },
    { kind: 'sponge', tick: 0, at: { x: 9, y: 20 } },
    { kind: 'grease', tick: 6, at: { x: 6, y: 13.5 } },
    { kind: 'grease', tick: 48, at: { x: 1.2, y: 14 } },
    // and 4 more of grease
],
contacts: [
    {
        first: 'sponge',
        second: 'grease',
        effects: [
            { type: 'damage', side: 'first', amount: 1 },
            {
                type: 'apply',
                side: 'first',
                status: 'greased',
            },
            { type: 'remove', side: 'second' },
        ],
    },
    {
        first: 'bubble',
        second: 'grease',
        effects: [
            { type: 'remove', side: 'first' },
            { type: 'damage', side: 'second', amount: 1 },
        ],
    },
],
transitions: [
    {
        to: 'worn',
        when: {
            type: 'counter',
            counter: 'fallen',
            comparison: 'at-least',
            value: 1,
        },
    },
],
outcomes: [
    {
        result: 'lost',
        when: { type: 'state', state: 'worn' },
    },
],
```

Look: Drag to move. You shoot by yourself.

### 2. Pop it, then wipe it up

Popped grease leaves one droplet, which runs away and grows back into grease if you let it. One for one, so a mess never gets out of hand. Each droplet you wipe is worth more than the last, until something hurts you.

```ts
counters: { spots: 15, score: 0, streak: 0 },
paths: [
    {
        id: 'trickle',
        points: [{ x: 9, y: 11 }, { x: 9, y: 14.5 }],
    },
],
kinds: [
    // Changed: grease
    {
        id: 'grease',
        radius: 0.9,
        health: 2,
        tags: ['greasy'],
        movement: [
            {
                type: 'seek',
                target: 'sponge',
                range: 40,
                speed: 0.12,
            },
        ],
        drops: [
            {
                on: 'defeat',
                kind: 'droplet',
                offset: { x: -1, y: 0 },
            },
            {
                on: 'defeat',
                kind: 'sparkle',
                offset: { x: 1, y: 0 },
                chance: 0.75,
            },
        ],
    },
    {
        id: 'droplet',
        radius: 0.5,
        lifetime: 108,
        movement: [
            {
                type: 'flee',
                target: 'sponge',
                range: 3.5,
                speed: 0.3,
            },
            { type: 'path', path: 'trickle', speed: 0.07 },
            { type: 'patrol', axis: 'y', speed: 0.1 },
        ],
        drops: [{ on: 'expire', kind: 'grease' }],
    },
    {
        id: 'sparkle',
        radius: 0.4,
        lifetime: 96,
        movement: [
            {
                type: 'seek',
                target: 'sponge',
                range: 4,
                speed: 0.5,
            },
        ],
    },
],
contacts: [
    {
        first: 'sponge',
        second: 'droplet',
        state: 'scrub',
        effects: [{ type: 'add', counter: 'spots', amount: -1 }],
    },
    {
        first: 'sponge',
        second: 'droplet',
        effects: [
            { type: 'remove', side: 'second' },
            { type: 'add', counter: 'streak', amount: 1 },
            {
                type: 'add',
                counter: 'score',
                amount: 5,
                times: 'streak',
            },
        ],
    },
    {
        first: 'sponge',
        second: 'sparkle',
        effects: [
            { type: 'remove', side: 'second' },
            { type: 'add', counter: 'score', amount: 5 },
        ],
    },
    // Changed: sponge and grease
    {
        first: 'sponge',
        second: 'grease',
        effects: [
            { type: 'damage', side: 'first', amount: 1 },
            { type: 'set', counter: 'streak', to: 0 },
            {
                type: 'apply',
                side: 'first',
                status: 'greased',
            },
            { type: 'remove', side: 'second' },
        ],
    },
],
```

Look: A droplet gives up when it is cornered.

### 3. Things that hurt everybody

Soda bursts into a splash. A splash hurts grease, you and other cans, so one bubble can set off a whole row. It also leaves greasy things foaming, and the foam spreads by touch. Marbles roll in their lanes, and cups are solid. Soap heals when you come near it.

```ts
statuses: [
    {
        id: 'fizzy',
        duration: 30,
        tags: ['foaming'],
        damage: { amount: 1, every: 24 },
        drops: [{ on: 'defeat', kind: 'sparkle' }],
    },
    { id: 'fresh', duration: 24, clears: ['greased'] },
],
kinds: [
    // Changed: droplet
    {
        id: 'droplet',
        radius: 0.5,
        lifetime: 108,
        movement: [
            {
                type: 'flee',
                target: 'sponge',
                range: 3.5,
                speed: 0.3,
            },
            { type: 'path', path: 'trickle', speed: 0.07 },
            {
                type: 'prowl',
                speed: 0.1,
                cell: 1,
                walls: 'cup',
                target: 'sponge',
                ahead: 2,
                beyond: 9,
            },
            { type: 'patrol', axis: 'y', speed: 0.1 },
        ],
        drops: [{ on: 'expire', kind: 'grease' }],
    },
    // Changed: sparkle
    {
        id: 'sparkle',
        radius: 0.4,
        lifetime: 96,
        movement: [
            {
                type: 'seek',
                target: 'sponge',
                range: 4,
                speed: 0.5,
            },
            {
                type: 'march',
                speed: 0.03,
                drops: 1,
                together: 'sparkle',
                turns: 'marble',
                hurry: 2,
            },
        ],
    },
    {
        id: 'pan',
        radius: 1.5,
        health: 6,
        tags: ['greasy'],
        emitter: { kind: 'grease', cooldown: 144 },
        drops: [{ on: 'defeat', kind: 'soap' }],
    },
    {
        id: 'cup',
        radius: 1,
        emitter: {
            kind: 'sparkle',
            cooldown: 120,
            chance: 0.4,
            place: 'anywhere',
        },
    },
    { id: 'marble', radius: 0.6 },
    {
        id: 'soda',
        radius: 0.7,
        health: 1,
        drops: [{ on: 'defeat', kind: 'splash' }],
    },
    { id: 'splash', radius: 2.4, lifetime: 2 },
    { id: 'soap', radius: 0.8 },
],
spawns: [
    { kind: 'pan', tick: 0, at: { x: 3, y: 5.5 } },
    {
        kind: 'pan',
        tick: 0,
        at: { x: 15, y: 5.5 },
        health: 4,
    },
    { kind: 'cup', tick: 0, at: { x: 1.2, y: 11 } },
    { kind: 'cup', tick: 0, at: { x: 16.8, y: 11 } },
    {
        kind: 'marble',
        tick: 0,
        at: { x: 5, y: 11 },
        velocity: { x: 0.35, y: 0 },
    },
    // and 2 more of cup
    {
        kind: 'marble',
        tick: 0,
        at: { x: 15.4, y: 18 },
        velocity: { x: 0, y: 0.3 },
    },
    { kind: 'soda', tick: 0, at: { x: 6.2, y: 7.4 } },
    { kind: 'soda', tick: 0, at: { x: 11.8, y: 7.4 } },
    // and 3 more of soda
    { kind: 'soap', tick: 0, at: { x: 2.6, y: 21 } },
    { kind: 'soap', tick: 360, at: { x: 2.6, y: 21 } },
],
contacts: [
    {
        first: 'sponge',
        second: 'splash',
        effects: [
            { type: 'damage', side: 'first', amount: 1 },
            { type: 'set', counter: 'streak', to: 0 },
        ],
    },
    {
        first: 'bubble',
        second: 'pan',
        effects: [
            { type: 'remove', side: 'first' },
            { type: 'damage', side: 'second', amount: 1 },
            { type: 'add', counter: 'score', amount: 1 },
            {
                type: 'add',
                counter: 'score',
                amount: 9,
                chance: 0.1,
            },
        ],
    },
    {
        first: 'bubble',
        second: 'soda',
        effects: [
            { type: 'remove', side: 'first' },
            { type: 'damage', side: 'second', amount: 1 },
        ],
    },
    {
        first: 'splash',
        second: 'greasy',
        effects: [
            {
                type: 'apply',
                side: 'second',
                status: 'fizzy',
            },
        ],
    },
    {
        first: 'foaming',
        second: 'greasy',
        effects: [
            {
                type: 'apply',
                side: 'second',
                status: 'fizzy',
            },
        ],
    },
    {
        first: 'splash',
        second: 'grease',
        effects: [{ type: 'damage', side: 'second', amount: 2 }],
    },
    {
        first: 'splash',
        second: 'sponge',
        effects: [
            {
                type: 'push',
                side: 'second',
                share: 0,
                distance: 1.8,
            },
        ],
    },
    {
        first: 'cup',
        second: 'sponge',
        effects: [{ type: 'push', side: 'second' }],
    },
    {
        first: 'cup',
        second: 'grease',
        effects: [{ type: 'push', side: 'second' }],
    },
    {
        first: 'splash',
        second: 'soda',
        effects: [
            { type: 'damage', side: 'second', amount: 1 },
            {
                type: 'push',
                side: 'second',
                share: 0,
                distance: 0.2,
                way: { x: 0, y: 1 },
            },
        ],
    },
    {
        first: 'splash',
        second: 'pan',
        effects: [{ type: 'damage', side: 'second', amount: 3 }],
    },
    {
        first: 'marble',
        second: 'grease',
        effects: [{ type: 'damage', side: 'second', amount: 1 }],
    },
    {
        first: 'marble',
        second: 'cup',
        effects: [
            { type: 'bounce', side: 'first', axis: 'x' },
            { type: 'bounce', side: 'first', axis: 'y' },
        ],
    },
    {
        first: 'marble',
        second: 'sponge',
        effects: [
            { type: 'bounce', side: 'first', axis: 'x' },
            { type: 'bounce', side: 'first', axis: 'y' },
        ],
    },
],
proximity: [
    {
        first: 'marble',
        second: 'sponge',
        range: 1.5,
        enter: [{ type: 'damage', side: 'second', amount: 1 }],
    },
    {
        first: 'sponge',
        second: 'soap',
        range: 2,
        enter: [
            { type: 'heal', side: 'first', amount: 3 },
            {
                type: 'apply',
                side: 'first',
                status: 'fresh',
            },
        ],
        leave: [{ type: 'remove', side: 'second' }],
    },
],
```

Look: Wait until the grease is next to a can.

### 4. Corks to kick

A touch launches a cork. It slides, bounces and stops by itself. It only hurts grease when it is fast enough, which is one line: a speed limit on the contact. A cork that has hit grease is oily, and slides farther.

```ts
statuses: [
    { id: 'oily', duration: 24, friction: 0.3 },
],
kinds: [
    {
        id: 'cork',
        radius: 0.6,
        edge: 'bounce',
        friction: 0.02,
    },
],
spawns: [
    { kind: 'cork', tick: 0, at: { x: 5.5, y: 18 } },
    { kind: 'cork', tick: 0, at: { x: 12.5, y: 18 } },
],
contacts: [
    {
        first: 'sponge',
        second: 'cork',
        effects: [{ type: 'launch', side: 'second', speed: 0.8 }],
    },
    {
        first: 'splash',
        second: 'cork',
        effects: [
            {
                type: 'launch',
                side: 'second',
                speed: 0.5,
                adds: true,
            },
            {
                type: 'launch',
                side: 'second',
                speed: 0.1,
                adds: true,
                around: true,
            },
            {
                type: 'launch',
                side: 'second',
                speed: 0.1,
                adds: true,
                way: { x: 0, y: 1 },
            },
        ],
    },
    {
        first: 'cork',
        second: 'grease',
        speed: { above: 0.2 },
        effects: [{ type: 'damage', side: 'second', amount: 1 }],
    },
    {
        first: 'cork',
        second: 'grease',
        speed: { above: 0.2 },
        when: {
            type: 'counter',
            counter: 'streak',
            comparison: 'at-least',
            value: 3,
        },
        effects: [{ type: 'damage', side: 'second', amount: 1 }],
    },
    {
        first: 'cork',
        second: 'grease',
        effects: [
            { type: 'bounce', side: 'first', keep: 0.6 },
            {
                type: 'apply',
                side: 'first',
                status: 'oily',
            },
        ],
    },
    {
        first: 'cork',
        second: 'cork',
        effects: [
            { type: 'bounce', side: 'first', share: 0.5 },
            { type: 'bounce', side: 'second', share: 0.5 },
        ],
    },
    {
        first: 'cork',
        second: 'cup',
        effects: [{ type: 'bounce', side: 'first', keep: 0.8 }],
    },
],
```

Look: Kick one into a crowd.

### 5. A duck with a following

The duck patrols and leaves tablets. A tablet gives you suds that circle you and scare grease away. It also launches fizz that finds its own target. Ducklings paddle after the duck in a line, and break off for a droplet.

```ts
statuses: [
    {
        id: 'sudsy',
        duration: 60,
        size: 1.25,
        emitter: {
            kind: 'bubble',
            cooldown: 16,
            aim: {
                target: 'greasy',
                range: 8,
                speed: 0.9,
                select: 'weakest',
            },
        },
        carries: [{ kind: 'suds', count: 3 }],
    },
    {
        id: 'scared',
        duration: 18,
        reverses: true,
        movement: [
            {
                type: 'flee',
                target: 'sponge',
                range: 40,
                speed: 0.2,
            },
        ],
    },
],
kinds: [
    {
        id: 'suds',
        radius: 0.7,
        movement: [{ type: 'orbit', distance: 3.8, period: 30 }],
    },
    {
        id: 'duck',
        radius: 0.9,
        movement: [{ type: 'patrol', axis: 'x', speed: 0.12 }],
        emitter: {
            kind: 'tablet',
            cooldown: 96,
            velocity: { x: -0.05, y: 0 },
            turns: true,
            near: { target: 'sponge', range: 60, within: 170 },
        },
        turns: { most: 30, backs: { within: 20, ticks: 3 } },
        carries: [{ kind: 'duckling' }, { kind: 'wake' }],
    },
    {
        id: 'wake',
        radius: 0.4,
        movement: [{ type: 'mount', ahead: -1.5, aside: 0.2 }],
    },
    {
        id: 'duckling',
        radius: 0.5,
        movement: [
            {
                type: 'seek',
                target: 'droplet',
                range: 5,
                speed: 0.25,
                around: 'owner',
                select: 'furthest-along',
            },
            {
                type: 'seek',
                target: 'sparkle',
                range: 4,
                speed: 0.25,
                around: 'owner',
            },
            {
                type: 'follow',
                distance: 1.7,
                speed: 0.25,
                trail: true,
            },
        ],
    },
    { id: 'stray', radius: 0.5 },
    {
        id: 'tablet',
        radius: 0.6,
        box: { width: 1.4, height: 1.2 },
        lifetime: 120,
        drops: [
            {
                on: 'remove',
                kind: 'fizz',
                velocity: { x: -0.5, y: -0.4 },
            },
            {
                on: 'remove',
                kind: 'fizz',
                velocity: { x: 0, y: -0.65 },
            },
            {
                on: 'remove',
                kind: 'fizz',
                velocity: { x: 0.5, y: -0.4 },
            },
        ],
    },
    {
        id: 'fizz',
        radius: 0.4,
        lifetime: 48,
        gravity: { x: 0, y: 0.02 },
        movement: [
            {
                type: 'seek',
                target: 'greasy',
                range: 4,
                speed: 0.6,
                select: 'strongest',
            },
            {
                type: 'seek',
                target: 'grease',
                range: 7,
                speed: 0.6,
                select: 'first',
            },
        ],
    },
],
spawns: [
    { kind: 'duck', tick: 0, at: { x: 6, y: 24.6 } },
    { kind: 'stray', tick: 0, at: { x: 13, y: 24.6 } },
],
contacts: [
    {
        first: 'duck',
        second: 'stray',
        effects: [
            { type: 'join', side: 'second' },
            {
                type: 'become',
                side: 'second',
                kind: 'duckling',
            },
        ],
    },
    {
        first: 'duckling',
        second: 'droplet',
        effects: [{ type: 'remove', side: 'second' }],
    },
    {
        first: 'sponge',
        second: 'tablet',
        effects: [
            { type: 'remove', side: 'second' },
            {
                type: 'apply',
                side: 'first',
                status: 'sudsy',
            },
            { type: 'add', counter: 'score', amount: 5 },
        ],
    },
    {
        first: 'suds',
        second: 'grease',
        effects: [
            {
                type: 'apply',
                side: 'second',
                status: 'scared',
            },
        ],
    },
    {
        first: 'fizz',
        second: 'grease',
        effects: [
            { type: 'remove', side: 'first' },
            { type: 'damage', side: 'second', amount: 2 },
        ],
    },
    {
        first: 'fizz',
        second: 'pan',
        effects: [
            { type: 'remove', side: 'first' },
            { type: 'damage', side: 'second', amount: 2 },
            { type: 'add', counter: 'score', amount: 2 },
        ],
    },
    {
        first: 'fizz',
        second: 'soda',
        effects: [
            { type: 'remove', side: 'first' },
            { type: 'damage', side: 'second', amount: 1 },
        ],
    },
],
```

Look: Grab a tablet by the duck when there is a crowd.

### 6. A finale in four parts

States give the game chapters: scrub, pull, clog and rinse. A transition leads from each to the next, and rules can belong to one of them. The plug gurgles before the boss comes out, because a boss needs an entrance. Two buttons spend points on help.

```ts
counters: { pulled: 0, rinsed: 0 },
states: ['pull', 'clog', 'rinse'],
kinds: [
    // Changed: fizz
    {
        id: 'fizz',
        radius: 0.4,
        lifetime: 48,
        gravity: { x: 0, y: 0.02 },
        movement: [
            {
                type: 'seek',
                target: 'clog',
                range: 40,
                speed: 0.6,
            },
            {
                type: 'seek',
                target: 'greasy',
                range: 4,
                speed: 0.6,
                select: 'strongest',
            },
            {
                type: 'seek',
                target: 'grease',
                range: 7,
                speed: 0.6,
                select: 'first',
            },
        ],
    },
    {
        id: 'plug',
        radius: 1.1,
        drops: [
            { on: 'remove', kind: 'gurgle' },
            {
                on: 'remove',
                kind: 'soap',
                offset: { x: 0, y: 6 },
            },
        ],
    },
    {
        id: 'gurgle',
        radius: 1.6,
        lifetime: 30,
        drops: [{ on: 'expire', kind: 'clog' }],
    },
    {
        id: 'clog',
        radius: 1.9,
        health: 30,
        tags: ['greasy'],
        movement: [
            {
                type: 'seek',
                target: 'sponge',
                range: 40,
                speed: 0.1,
            },
        ],
        emitter: {
            kind: 'spit',
            cooldown: 34,
            aim: { target: 'sponge', range: 40, speed: 0.34 },
        },
        drops: [
            { on: 'defeat', kind: 'swirl' },
            {
                on: 'defeat',
                counter: 'score',
                amount: 100,
            },
            {
                on: 'defeat',
                counter: 'score',
                amount: 5,
                times: 'streak',
            },
        ],
        carries: [{ kind: 'gunk', count: 2, return: 24 }],
    },
    {
        id: 'gunk',
        radius: 0.6,
        movement: [{ type: 'orbit', distance: 3, period: 48 }],
    },
    { id: 'spit', radius: 0.4, lifetime: 60 },
    { id: 'swirl', radius: 1.4 },
],
spawns: [
    { kind: 'plug', tick: 0, at: { x: 9, y: 14.5 } },
    {
        state: 'clog',
        kind: 'soap',
        tick: 24,
        at: { x: 15.4, y: 18 },
    },
],
commands: [
    {
        id: 'swap',
        target: 'soap',
        state: 'clog',
        cost: { counter: 'score', amount: 100 },
        effects: [
            {
                type: 'become',
                side: 'first',
                kind: 'tablet',
            },
        ],
    },
    {
        id: 'dodge',
        target: 'sponge',
        with: 'cork',
        state: 'clog',
        cost: { counter: 'score', amount: 20 },
        effects: [{ type: 'swap' }],
    },
],
contacts: [
    {
        first: 'sponge',
        second: 'spit',
        effects: [
            { type: 'damage', side: 'first', amount: 1 },
            { type: 'set', counter: 'streak', to: 0 },
            {
                type: 'apply',
                side: 'first',
                status: 'greased',
            },
            { type: 'remove', side: 'second' },
        ],
    },
    {
        first: 'sponge',
        second: 'plug',
        state: 'pull',
        effects: [
            { type: 'remove', side: 'second' },
            { type: 'add', counter: 'pulled', amount: 1 },
            { type: 'add', counter: 'score', amount: 50 },
        ],
    },
    {
        first: 'sponge',
        second: 'swirl',
        state: 'rinse',
        effects: [
            {
                type: 'clear',
                side: 'first',
                status: 'sudsy',
            },
            { type: 'add', counter: 'rinsed', amount: 1 },
        ],
    },
    {
        first: 'bubble',
        second: 'gunk',
        effects: [
            { type: 'remove', side: 'first' },
            { type: 'remove', side: 'second' },
        ],
    },
    {
        first: 'bubble',
        second: 'clog',
        effects: [
            { type: 'remove', side: 'first' },
            { type: 'damage', side: 'second', amount: 1 },
            { type: 'add', counter: 'score', amount: 1 },
        ],
    },
    {
        first: 'fizz',
        second: 'clog',
        effects: [
            { type: 'remove', side: 'first' },
            { type: 'damage', side: 'second', amount: 3 },
            { type: 'add', counter: 'score', amount: 3 },
            {
                type: 'spawn',
                side: 'second',
                kind: 'sparkle',
                speed: 0.3,
            },
        ],
    },
    {
        first: 'splash',
        second: 'clog',
        effects: [{ type: 'damage', side: 'second', amount: 4 }],
    },
],
proximity: [
    {
        first: 'clog',
        second: 'sponge',
        range: 2.8,
        enter: [{ type: 'damage', side: 'second', amount: 1 }],
    },
],
timers: [
    {
        at: 6,
        state: 'clog',
        target: 'sponge',
        effects: [
            {
                type: 'apply',
                side: 'first',
                status: 'fresh',
            },
        ],
    },
],
transitions: [
    {
        from: 'scrub',
        to: 'pull',
        when: {
            type: 'counter',
            counter: 'spots',
            comparison: 'at-most',
            value: 0,
        },
    },
    {
        from: 'pull',
        to: 'clog',
        when: {
            type: 'counter',
            counter: 'pulled',
            comparison: 'at-least',
            value: 1,
        },
    },
    {
        from: 'clog',
        to: 'rinse',
        when: {
            type: 'count',
            of: 'swirl',
            comparison: 'at-least',
            value: 1,
        },
    },
],
outcomes: [
    {
        result: 'won',
        when: {
            type: 'counter',
            counter: 'rinsed',
            comparison: 'at-least',
            value: 1,
        },
    },
],
```

Look: It takes about a minute to get to the clog.

### 7. A clock and a dinner rush

One timer counts seconds. Another goes off once, half a minute in, as more grease walks in from the top. After three minutes the game is lost.

```ts
counters: { seconds: 0, rush: 0 },
timers: [
    {
        at: 12,
        every: 12,
        effects: [{ type: 'add', counter: 'seconds', amount: 1 }],
    },
    {
        at: 360,
        effects: [{ type: 'add', counter: 'rush', amount: 1 }],
    },
],
outcomes: [
    {
        result: 'lost',
        when: { type: 'tick', atLeast: 2160 },
    },
],
```

Look: This is the whole game.

## Make it your own

Each of these is one change to the finished game.

### A row of sodas

Six cans across the sink. One bubble sets them all off.

```ts
spawns: [
    { kind: 'soda', tick: 0, at: { x: 3, y: 17 } },
    { kind: 'soda', tick: 0, at: { x: 5, y: 17 } },
    // and 4 more of soda
],
```

### A bigger family

The duck brings four ducklings, and they eat the droplets before you get there.

```ts
kinds: [
    // Changed: duck
    {
        id: 'duck',
        radius: 0.9,
        movement: [{ type: 'patrol', axis: 'x', speed: 0.12 }],
        emitter: {
            kind: 'tablet',
            cooldown: 96,
            velocity: { x: -0.05, y: 0 },
            turns: true,
            near: { target: 'sponge', range: 60, within: 170 },
        },
        turns: { most: 30, backs: { within: 20, ticks: 3 } },
        carries: [{ kind: 'duckling', count: 4 }, { kind: 'wake' }],
    },
],
```

### Sudsy for longer

The suds from a tablet last fifteen seconds instead of five.

```ts
statuses: [
    // Changed: sudsy
    {
        id: 'sudsy',
        duration: 180,
        size: 1.25,
        emitter: {
            kind: 'bubble',
            cooldown: 16,
            aim: {
                target: 'greasy',
                range: 8,
                speed: 0.9,
                select: 'weakest',
            },
        },
        carries: [{ kind: 'suds', count: 3 }],
    },
],
```

## The same idea in other games

- A boss with an entrance, a guard and a second form
- A chain of things that set each other off
- A companion that collects things for you

## Its files

- [game.ts](https://raw.githubusercontent.com/pmark/web-game-dsl/main/demos/kitchen-sink/game.ts): All the rules, with a comment on most of them
- [features.ts](https://raw.githubusercontent.com/pmark/web-game-dsl/main/demos/kitchen-sink/features.ts): Every option, and where the game uses it
- [bot.ts](https://raw.githubusercontent.com/pmark/web-game-dsl/main/demos/kitchen-sink/bot.ts): Plays the same winning run each time
- [main.ts](https://raw.githubusercontent.com/pmark/web-game-dsl/main/demos/kitchen-sink/main.ts): The page, with a log of every rule that fires
- [kitchen-sink.test.ts](https://raw.githubusercontent.com/pmark/web-game-dsl/main/demos/kitchen-sink/kitchen-sink.test.ts): Fails when the engine has an option that isn’t used here

## Start your own

Its page is made by hand, so `--from kitchen-sink` isn't possible. Start from `honey-hurry`, and bring over the rules that you want:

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
