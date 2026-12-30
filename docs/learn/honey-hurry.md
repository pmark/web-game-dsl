# How to make a game like Honey Hurry

> A whole game in one short file of rules. A swarm that grows, a load that gets more tempting with each flower, and rain that you can see coming. Each part is a few rules. Together they ask one question all the time: one more flower, or home?

- Play it: https://pmark.github.io/web-game-dsl/honey-hurry/
- The same lesson as a page, where each step can be played: https://pmark.github.io/web-game-dsl/learn/honey-hurry/
- Source: https://github.com/pmark/web-game-dsl/tree/main/demos/honey-hurry
- It runs at 20 ticks a second. Speeds are arena units per tick, and durations are ticks.

Each step runs by itself. The code is taken from the finished game, and after the last step you have all of its rules.

- An entry under `// Changed: …` takes the place of the one that it names. Every other entry is new.
- Counters and states are added to the ones that are there.
- Long lists of spawns are cut short. The files below have them all, and the order of the rules.

## Build it step by step

### 1. A bee and flowers

The bee goes where you point. An unseen meadow has an emitter, which puts a flower anywhere every so often. Touching a flower removes it and counts it.

```ts
arena: { width: 24, height: 24 },
seed: 1,
counters: { pollen: 0 },
limits: { entities: 140 },
kinds: [
    { id: 'flower', radius: 0.65, tags: ['bloom'] },
    {
        id: 'meadow',
        radius: 0.1,
        emitter: {
            kind: 'flower',
            cooldown: 14,
            place: 'anywhere',
        },
    },
    {
        id: 'bee',
        radius: 0.6,
        tags: ['winged'],
        movement: [{ type: 'pointer', speed: 0.26 }],
    },
],
spawns: [
    { kind: 'bee', tick: 0, at: { x: 12, y: 15 } },
    { kind: 'meadow', tick: 0, at: { x: 12, y: 12 } },
    {
        kind: 'flower',
        tick: 0,
        at: { x: 17.97, y: 12.599 },
    },
    {
        kind: 'flower',
        tick: 0,
        at: { x: 18.717, y: 17.991 },
    },
    // and 8 more of flower
],
contacts: [
    {
        first: 'winged',
        second: 'flower',
        effects: [
            { type: 'remove', side: 'second' },
            { type: 'add', counter: 'pollen', amount: 1 },
        ],
    },
],
```

Look: Drag on the meadow to take over from the bot.

### 2. Every flower turns out a bee

The flower’s contact gets one more effect: spawn a worker. Workers have the same movement as the queen, so they all go where you point. A small push keeps them apart, and an unseen court around the queen gives her room. That is the whole swarm.

```ts
kinds: [
    // Changed: bee
    {
        id: 'bee',
        radius: 0.6,
        tags: ['winged'],
        movement: [{ type: 'pointer', speed: 0.26 }],
        carries: [{ kind: 'court' }],
    },
    {
        id: 'worker',
        radius: 0.6,
        tags: ['winged'],
        movement: [{ type: 'pointer', speed: 0.26 }],
    },
    {
        id: 'court',
        radius: 2.2,
        movement: [{ type: 'orbit', distance: 0.01, period: 20 }],
    },
],
contacts: [
    {
        first: 'court',
        second: 'worker',
        effects: [{ type: 'push', side: 'second' }],
    },
    {
        first: 'worker',
        second: 'worker',
        effects: [{ type: 'push', side: 'second' }],
    },
    // Changed: winged and flower
    {
        first: 'winged',
        second: 'flower',
        effects: [
            { type: 'remove', side: 'second' },
            {
                type: 'spawn',
                side: 'second',
                kind: 'worker',
            },
            { type: 'add', counter: 'pollen', amount: 1 },
        ],
    },
],
```

Look: Turn sharply and see it stretch and close up again.

### 3. A hive, and a load worth carrying

The load adds 2 times the flowers in it, less 1. So one flower is worth 1, two are worth 4 and ten are worth 100. The hive turns the load into honey and sets it back to nothing.

```ts
counters: { honey: 0, goal: 500, nectar: 0 },
kinds: [
    { id: 'hive', radius: 1.6, tags: ['home'] },
],
spawns: [
    { kind: 'hive', tick: 0, at: { x: 12, y: 12 } },
],
contacts: [
    // Changed: winged and flower
    {
        first: 'winged',
        second: 'flower',
        effects: [
            { type: 'remove', side: 'second' },
            {
                type: 'spawn',
                side: 'second',
                kind: 'worker',
            },
            { type: 'add', counter: 'pollen', amount: 1 },
            {
                type: 'add',
                counter: 'nectar',
                amount: 2,
                times: 'pollen',
            },
            { type: 'add', counter: 'nectar', amount: -1 },
        ],
    },
    {
        first: 'bee',
        second: 'home',
        effects: [
            {
                type: 'add',
                counter: 'honey',
                amount: 1,
                times: 'nectar',
            },
            { type: 'set', counter: 'pollen', to: 0 },
            { type: 'set', counter: 'nectar', to: 0 },
        ],
    },
],
proximity: [
    {
        first: 'bee',
        second: 'home',
        range: 5,
        leave: [{ type: 'become', side: 'second', kind: 'hive' }],
    },
],
```

Look: One trip with ten flowers pays twice as much as two trips with five.

### 4. A hive that opens for the queen

Only the queen’s touch brings honey home, and players have to see that. When she comes near, a proximity rule turns the hive into another kind with an open door, and back when she leaves. A worker that touches a shut hive makes the queen sparkle.

```ts
statuses: [
    { id: 'asking', duration: 30 },
],
kinds: [
    { id: 'openHive', radius: 1.6, tags: ['home'] },
],
contacts: [
    {
        first: 'worker',
        second: 'hive',
        effects: [
            {
                type: 'apply',
                side: 'second',
                status: 'asking',
            },
        ],
    },
],
proximity: [
    // Changed: bee and home
    {
        first: 'bee',
        second: 'home',
        range: 5,
        enter: [
            {
                type: 'become',
                side: 'second',
                kind: 'openHive',
            },
        ],
        leave: [{ type: 'become', side: 'second', kind: 'hive' }],
    },
],
```

Look: Pass at a distance, then come close, and watch the door.

### 5. Rain that you can see coming

A timer sets the load to nothing every twelve seconds. Everything else here is warning: a counter that runs down and darkens the meadow, a cloud, thunder and the first drops. A danger is only fair if you could have known.

```ts
counters: { lost: 0, shower: 12, rumbles: 0, time: 54, sky: 240 },
kinds: [
    { id: 'cloud', radius: 1, lifetime: 110 },
    { id: 'drop', radius: 0.3, lifetime: 7 },
],
spawns: [
    {
        kind: 'cloud',
        tick: 160,
        at: { x: 12, y: 1 },
        velocity: { x: 0, y: 0.015 },
    },
    {
        kind: 'drop',
        tick: 195,
        at: { x: 1, y: 1 },
        velocity: { x: -0.08, y: 0.6 },
    },
    {
        kind: 'drop',
        tick: 198,
        at: { x: 17.608, y: 11.256 },
        velocity: { x: -0.08, y: 0.6 },
    },
    // and 538 more of drop
    {
        kind: 'cloud',
        tick: 400,
        at: { x: 12, y: 1 },
        velocity: { x: 0, y: 0.015 },
    },
    // and 2 more of cloud
],
timers: [
    {
        at: 1,
        every: 1,
        effects: [{ type: 'add', counter: 'sky', amount: -1 }],
    },
    {
        at: 200,
        every: 240,
        effects: [{ type: 'add', counter: 'rumbles', amount: 1 }],
    },
    {
        at: 270,
        every: 240,
        effects: [{ type: 'set', counter: 'sky', to: 210 }],
    },
    {
        at: 20,
        every: 20,
        effects: [
            { type: 'add', counter: 'shower', amount: -1 },
            { type: 'add', counter: 'time', amount: -1 },
        ],
    },
    {
        at: 240,
        every: 240,
        effects: [
            {
                type: 'add',
                counter: 'lost',
                amount: 1,
                times: 'nectar',
            },
            { type: 'set', counter: 'pollen', to: 0 },
            { type: 'set', counter: 'nectar', to: 0 },
            { type: 'set', counter: 'shower', to: 12 },
        ],
    },
],
outcomes: [
    {
        result: 'won',
        when: {
            type: 'counter',
            counter: 'honey',
            comparison: 'at-least',
            value: 500,
        },
    },
    {
        result: 'lost',
        when: { type: 'tick', atLeast: 1080 },
    },
],
```

Look: The picture gets dark before the rain. That is your cue to fly home.

### 6. Stones, a log and brambles

They share the tag solid, and one rule pushes anything with wings out of anything solid. The swarm parts around a stone and closes up behind it. No code flocks.

```ts
kinds: [
    { id: 'stone', radius: 1.5, tags: ['solid'] },
    {
        id: 'bramble',
        radius: 1.3,
        tags: ['solid', 'thorny'],
    },
    {
        id: 'log',
        radius: 0.6,
        box: { width: 4.4, height: 1.3 },
        tags: ['solid'],
    },
],
spawns: [
    { kind: 'stone', at: { x: 5.5, y: 7 }, tick: 0 },
    { kind: 'log', at: { x: 11, y: 18.5 }, tick: 0 },
    { kind: 'bramble', at: { x: 17.3, y: 5 }, tick: 0 },
    { kind: 'bramble', at: { x: 21.7, y: 5 }, tick: 0 },
],
contacts: [
    {
        first: 'solid',
        second: 'winged',
        effects: [{ type: 'push', side: 'second' }],
    },
    {
        first: 'solid',
        second: 'bloom',
        effects: [{ type: 'push', side: 'second' }],
    },
],
```

Look: Fly a big swarm over the log.

### 7. Something rare in a tight place

Golden flowers count as four, and grow only in the gap between two brambles. Royal jelly makes the bees fast for a while, and a bramble dazes only what hits it fast. So the two treats get in each other’s way.

```ts
counters: { gold: 0, jelly: 0 },
statuses: [
    { id: 'fast', duration: 3, speed: 1.8 },
    { id: 'stunned', duration: 60 },
],
kinds: [
    {
        id: 'gold',
        radius: 0.8,
        lifetime: 160,
        tags: ['bloom'],
    },
    {
        id: 'jelly',
        radius: 0.8,
        lifetime: 200,
        tags: ['bloom'],
    },
    {
        id: 'crack',
        radius: 0.1,
        emitter: { kind: 'gold', cooldown: 170, chance: 0.6 },
    },
    {
        id: 'comb',
        radius: 0.1,
        emitter: {
            kind: 'jelly',
            cooldown: 130,
            chance: 0.4,
            place: 'anywhere',
        },
    },
    { id: 'rush', radius: 11.9, lifetime: 120 },
    {
        id: 'dazed',
        radius: 0.6,
        lifetime: 60,
        drops: [{ kind: 'worker', on: 'expire' }],
    },
    {
        id: 'dazedBee',
        radius: 0.6,
        lifetime: 60,
        drops: [{ kind: 'bee', on: 'expire' }],
    },
],
spawns: [
    { kind: 'comb', tick: 0, at: { x: 12, y: 12 } },
    { kind: 'crack', at: { x: 19.5, y: 5 }, tick: 0 },
],
contacts: [
    {
        first: 'thorny',
        second: 'bee',
        speed: { above: 0.3 },
        effects: [
            {
                type: 'apply',
                side: 'second',
                status: 'stunned',
            },
            {
                type: 'become',
                side: 'second',
                kind: 'dazedBee',
            },
        ],
    },
    {
        first: 'thorny',
        second: 'worker',
        speed: { above: 0.3 },
        effects: [
            {
                type: 'apply',
                side: 'second',
                status: 'stunned',
            },
            {
                type: 'become',
                side: 'second',
                kind: 'dazed',
            },
        ],
    },
    {
        first: 'winged',
        second: 'gold',
        effects: [
            { type: 'remove', side: 'second' },
            {
                type: 'spawn',
                side: 'second',
                kind: 'worker',
            },
            { type: 'add', counter: 'gold', amount: 1 },
            { type: 'add', counter: 'pollen', amount: 1 },
            {
                type: 'add',
                counter: 'nectar',
                amount: 2,
                times: 'pollen',
            },
            { type: 'add', counter: 'nectar', amount: -1 },
            { type: 'add', counter: 'pollen', amount: 1 },
            {
                type: 'add',
                counter: 'nectar',
                amount: 2,
                times: 'pollen',
            },
            { type: 'add', counter: 'nectar', amount: -1 },
            { type: 'add', counter: 'pollen', amount: 1 },
            {
                type: 'add',
                counter: 'nectar',
                amount: 2,
                times: 'pollen',
            },
            { type: 'add', counter: 'nectar', amount: -1 },
            { type: 'add', counter: 'pollen', amount: 1 },
            {
                type: 'add',
                counter: 'nectar',
                amount: 2,
                times: 'pollen',
            },
            { type: 'add', counter: 'nectar', amount: -1 },
        ],
    },
    {
        first: 'winged',
        second: 'jelly',
        effects: [
            { type: 'remove', side: 'second' },
            {
                type: 'spawn',
                side: 'second',
                kind: 'rush',
            },
            { type: 'add', counter: 'jelly', amount: 1 },
        ],
    },
    {
        first: 'rush',
        second: 'winged',
        effects: [
            {
                type: 'apply',
                side: 'second',
                status: 'fast',
            },
        ],
    },
],
```

Look: Get the jelly, then try the gap.

### 8. A bell when it is enough

A counter keeps what the honey would be with the load at home. When it reaches the goal, the game goes to another state, and a bell and a ring from the hive hang on that. The rain can take it back.

```ts
counters: { total: 0, calls: 0 },
states: ['gather', 'enough'],
contacts: [
    // Changed: winged and flower
    {
        first: 'winged',
        second: 'flower',
        effects: [
            { type: 'remove', side: 'second' },
            {
                type: 'spawn',
                side: 'second',
                kind: 'worker',
            },
            { type: 'add', counter: 'pollen', amount: 1 },
            {
                type: 'add',
                counter: 'nectar',
                amount: 2,
                times: 'pollen',
            },
            { type: 'add', counter: 'nectar', amount: -1 },
            {
                type: 'add',
                counter: 'total',
                amount: 2,
                times: 'pollen',
            },
            { type: 'add', counter: 'total', amount: -1 },
        ],
    },
    // Changed: winged and gold
    {
        first: 'winged',
        second: 'gold',
        effects: [
            { type: 'remove', side: 'second' },
            {
                type: 'spawn',
                side: 'second',
                kind: 'worker',
            },
            { type: 'add', counter: 'gold', amount: 1 },
            { type: 'add', counter: 'pollen', amount: 1 },
            {
                type: 'add',
                counter: 'nectar',
                amount: 2,
                times: 'pollen',
            },
            { type: 'add', counter: 'nectar', amount: -1 },
            {
                type: 'add',
                counter: 'total',
                amount: 2,
                times: 'pollen',
            },
            { type: 'add', counter: 'total', amount: -1 },
            { type: 'add', counter: 'pollen', amount: 1 },
            {
                type: 'add',
                counter: 'nectar',
                amount: 2,
                times: 'pollen',
            },
            { type: 'add', counter: 'nectar', amount: -1 },
            {
                type: 'add',
                counter: 'total',
                amount: 2,
                times: 'pollen',
            },
            { type: 'add', counter: 'total', amount: -1 },
            { type: 'add', counter: 'pollen', amount: 1 },
            {
                type: 'add',
                counter: 'nectar',
                amount: 2,
                times: 'pollen',
            },
            { type: 'add', counter: 'nectar', amount: -1 },
            {
                type: 'add',
                counter: 'total',
                amount: 2,
                times: 'pollen',
            },
            { type: 'add', counter: 'total', amount: -1 },
            { type: 'add', counter: 'pollen', amount: 1 },
            {
                type: 'add',
                counter: 'nectar',
                amount: 2,
                times: 'pollen',
            },
            { type: 'add', counter: 'nectar', amount: -1 },
            {
                type: 'add',
                counter: 'total',
                amount: 2,
                times: 'pollen',
            },
            { type: 'add', counter: 'total', amount: -1 },
        ],
    },
],
timers: [
    {
        state: 'enough',
        at: 1,
        every: 24,
        effects: [{ type: 'add', counter: 'calls', amount: 1 }],
    },
    // Changed: at 240, every 240
    {
        at: 240,
        every: 240,
        effects: [
            {
                type: 'add',
                counter: 'lost',
                amount: 1,
                times: 'nectar',
            },
            {
                type: 'add',
                counter: 'total',
                amount: -1,
                times: 'nectar',
            },
            { type: 'set', counter: 'pollen', to: 0 },
            { type: 'set', counter: 'nectar', to: 0 },
            { type: 'set', counter: 'shower', to: 12 },
        ],
    },
],
transitions: [
    {
        from: 'gather',
        to: 'enough',
        when: {
            type: 'counter',
            counter: 'total',
            comparison: 'at-least',
            value: 500,
        },
    },
    {
        from: 'enough',
        to: 'gather',
        when: {
            type: 'counter',
            counter: 'total',
            comparison: 'at-most',
            value: 499,
        },
    },
],
```

Look: This is the whole game, as the first level has it.

## Make it your own

Each of these is one change to the finished game.

### Rain that makes flowers bloom

Each drop leaves a flower where it lands. The danger now feeds the swarm, and nobody wrote a rule for that.

```ts
kinds: [
    // Changed: drop
    {
        id: 'drop',
        radius: 0.3,
        lifetime: 7,
        drops: [{ kind: 'flower', on: 'expire' }],
    },
],
```

### Thicker brambles

Brambles daze any bee that flies at normal speed. Now you have to creep past them.

```ts
contacts: [
    // Changed: thorny and bee, with a speed
    {
        first: 'thorny',
        second: 'bee',
        speed: { above: 0.2 },
        effects: [
            {
                type: 'apply',
                side: 'second',
                status: 'stunned',
            },
            {
                type: 'become',
                side: 'second',
                kind: 'dazedBee',
            },
        ],
    },
    // Changed: thorny and worker, with a speed
    {
        first: 'thorny',
        second: 'worker',
        speed: { above: 0.2 },
        effects: [
            {
                type: 'apply',
                side: 'second',
                status: 'stunned',
            },
            {
                type: 'become',
                side: 'second',
                kind: 'dazed',
            },
        ],
    },
],
```

### A meadow in full bloom

Flowers come almost three times as fast. The swarm gets huge.

```ts
kinds: [
    // Changed: meadow
    {
        id: 'meadow',
        radius: 0.1,
        emitter: { kind: 'flower', cooldown: 5, place: 'anywhere' },
    },
],
```

## The same idea in other games

- A snowball that grows with everything it rolls over, and a sun that comes out
- A tram that fills with passengers who won’t wait for ever
- A diver who picks up one more shell while the air runs out

## Its files

- [spec.ts](https://raw.githubusercontent.com/pmark/web-game-dsl/main/demos/honey-hurry/spec.ts): All the rules, with one place for what differs between levels
- [game.ts](https://raw.githubusercontent.com/pmark/web-game-dsl/main/demos/honey-hurry/game.ts): Pictures, sounds, sparks and the background
- [player.ts](https://raw.githubusercontent.com/pmark/web-game-dsl/main/demos/honey-hurry/player.ts): The bot, with the hands of a machine or of a person
- [bot.ts](https://raw.githubusercontent.com/pmark/web-game-dsl/main/demos/honey-hurry/bot.ts): Players that test it, from idle to careful
- [honey-hurry.test.ts](https://raw.githubusercontent.com/pmark/web-game-dsl/main/demos/honey-hurry/honey-hurry.test.ts): What must stay true

## Start your own

This makes a game folder from a copy of it:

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
