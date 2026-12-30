# How to make a game like Pond

> A world that runs itself. Algae, minnows and pike eat each other, breed and starve. No rule says how many there should be. You only nudge them, with a pinch of food and a net.

- Play it: https://pmark.github.io/web-game-dsl/pond/
- The same lesson as a page, where each step can be played: https://pmark.github.io/web-game-dsl/learn/pond/
- Source: https://github.com/pmark/web-game-dsl/tree/main/demos/pond
- It runs at 12 ticks a second. Speeds are arena units per tick, and durations are ticks.

Each step runs by itself. The code is taken from the finished game, and after the last step you have all of its rules.

- An entry under `// Changed: …` takes the place of the one that it names. Every other entry is new.
- Counters and states are added to the ones that are there.
- Long lists of spawns are cut short. The files below have them all, and the order of the rules.

## Build it step by step

### 1. Algae that fill the pond

Algae send out a spore now and then, which lands anywhere. A spore that lands on algae is removed, and any other becomes algae when its time is up. So the pond fills quickly at first and then slows down, and no rule counts anything.

```ts
arena: { width: 18, height: 24 },
seed: 1,
limits: { entities: 260 },
kinds: [
    {
        id: 'algae',
        radius: 0.75,
        tags: ['green'],
        emitter: {
            kind: 'spore',
            cooldown: 36,
            chance: 0.5,
            place: 'anywhere',
        },
    },
    {
        id: 'spore',
        radius: 0.75,
        lifetime: 6,
        tags: ['green'],
        drops: [{ on: 'expire', kind: 'algae' }],
    },
],
spawns: [
    { kind: 'algae', tick: 0, at: { x: 3, y: 4 } },
    { kind: 'algae', tick: 0, at: { x: 8, y: 3 } },
    // and 12 more of algae
],
contacts: [
    {
        first: 'spore',
        second: 'algae',
        effects: [{ type: 'remove', side: 'first' }],
    },
],
```

Look: Wait half a minute. New algae only ever appear in the gaps.

### 2. Minnows that eat and rest

A minnow looks for the nearest algae. Eating makes it become another kind, the full minnow, which only drifts. When its lifetime ends, it leaves a hungry minnow in its place. Two kinds and a lifetime make an animal with moods.

```ts
kinds: [
    {
        id: 'minnow',
        radius: 0.55,
        health: 6,
        tags: ['fish', 'small'],
        movement: [
            {
                type: 'seek',
                target: 'algae',
                range: 7,
                speed: 0.13,
            },
            { type: 'patrol', axis: 'x', speed: 0.12 },
        ],
    },
    {
        id: 'fullMinnow',
        radius: 0.55,
        lifetime: 66,
        tags: ['fish', 'small'],
        movement: [{ type: 'patrol', axis: 'x', speed: 0.09 }],
        drops: [{ on: 'expire', kind: 'minnow' }],
    },
],
spawns: [
    { kind: 'minnow', tick: 0, at: { x: 4, y: 6 } },
    { kind: 'minnow', tick: 0, at: { x: 10, y: 6 } },
    // and 5 more of minnow
],
contacts: [
    {
        first: 'minnow',
        second: 'algae',
        effects: [
            { type: 'remove', side: 'second' },
            {
                type: 'become',
                side: 'first',
                kind: 'fullMinnow',
            },
        ],
    },
    {
        first: 'fish',
        second: 'fish',
        effects: [
            { type: 'push', side: 'first', share: 0.3 },
            { type: 'push', side: 'second', share: 0.3 },
        ],
    },
],
```

Look: The pale ones have just eaten. Watch one turn blue again and set off.

### 3. Hunger and young

A timer takes a little health from every fish, so a hungry one that finds nothing starves. Only full minnows have an emitter for young. Together these say that food decides how many fish there are.

```ts
kinds: [
    // Changed: fullMinnow
    {
        id: 'fullMinnow',
        radius: 0.55,
        lifetime: 66,
        tags: ['fish', 'small'],
        movement: [{ type: 'patrol', axis: 'x', speed: 0.09 }],
        emitter: { kind: 'fry', cooldown: 48, chance: 0.5 },
        drops: [{ on: 'expire', kind: 'minnow' }],
    },
    {
        id: 'fry',
        radius: 0.34,
        lifetime: 60,
        tags: ['small'],
        movement: [{ type: 'patrol', axis: 'y', speed: 0.08 }],
        drops: [{ on: 'expire', kind: 'minnow' }],
    },
],
timers: [
    {
        at: 24,
        every: 24,
        target: 'fish',
        effects: [{ type: 'damage', side: 'first', amount: 1 }],
    },
],
```

Look: The minnows boom while there is plenty, and then many of them starve.

### 4. Pike that hunt

Pike are built like minnows, and eat them. Minnows get one more line of movement, to flee from pike. It comes first in the list, so fear wins over hunger.

```ts
kinds: [
    // Changed: minnow
    {
        id: 'minnow',
        radius: 0.55,
        health: 6,
        tags: ['fish', 'small'],
        movement: [
            {
                type: 'flee',
                target: 'pike',
                range: 2.4,
                speed: 0.17,
            },
            {
                type: 'seek',
                target: 'algae',
                range: 7,
                speed: 0.13,
            },
            { type: 'patrol', axis: 'x', speed: 0.12 },
        ],
    },
    // Changed: fullMinnow
    {
        id: 'fullMinnow',
        radius: 0.55,
        lifetime: 66,
        tags: ['fish', 'small'],
        movement: [
            {
                type: 'flee',
                target: 'pike',
                range: 2.4,
                speed: 0.17,
            },
            { type: 'patrol', axis: 'x', speed: 0.09 },
        ],
        emitter: { kind: 'fry', cooldown: 48, chance: 0.5 },
        drops: [{ on: 'expire', kind: 'minnow' }],
    },
    // Changed: fry
    {
        id: 'fry',
        radius: 0.34,
        lifetime: 60,
        tags: ['small'],
        movement: [
            {
                type: 'flee',
                target: 'pike',
                range: 2,
                speed: 0.15,
            },
            { type: 'patrol', axis: 'y', speed: 0.08 },
        ],
        drops: [{ on: 'expire', kind: 'minnow' }],
    },
    {
        id: 'pike',
        radius: 1,
        health: 11,
        tags: ['fish', 'big'],
        movement: [
            {
                type: 'seek',
                target: 'small',
                range: 8,
                speed: 0.21,
            },
            { type: 'patrol', axis: 'y', speed: 0.14 },
        ],
    },
    {
        id: 'fullPike',
        radius: 1,
        lifetime: 120,
        tags: ['fish', 'big'],
        movement: [{ type: 'patrol', axis: 'x', speed: 0.09 }],
        emitter: { kind: 'pikelet', cooldown: 80, chance: 0.35 },
        drops: [{ on: 'expire', kind: 'pike' }],
    },
    {
        id: 'pikelet',
        radius: 0.55,
        lifetime: 160,
        tags: ['big'],
        movement: [{ type: 'patrol', axis: 'x', speed: 0.1 }],
        drops: [{ on: 'expire', kind: 'pike' }],
    },
],
spawns: [
    { kind: 'pike', tick: 0, at: { x: 16, y: 2 } },
    { kind: 'pike', tick: 0, at: { x: 2, y: 23 } },
],
contacts: [
    {
        first: 'pike',
        second: 'small',
        effects: [
            { type: 'remove', side: 'second' },
            {
                type: 'become',
                side: 'first',
                kind: 'fullPike',
            },
        ],
    },
],
```

Look: The crowd on top now depends on the crowd below it, half a minute late.

### 5. Your hand

An unseen hand goes to wherever you tap, in one tick. The food command drops a flake there, and the net command takes out a fish near the tap. Both cost something that comes back slowly, so you can only nudge.

```ts
counters: { food: 4, nets: 2, caught: 0 },
kinds: [
    { id: 'flake', radius: 0.4, lifetime: 150 },
    // Changed: minnow
    {
        id: 'minnow',
        radius: 0.55,
        health: 6,
        tags: ['fish', 'small'],
        movement: [
            {
                type: 'flee',
                target: 'pike',
                range: 2.4,
                speed: 0.17,
            },
            {
                type: 'seek',
                target: 'flake',
                range: 8,
                speed: 0.19,
            },
            {
                type: 'seek',
                target: 'algae',
                range: 7,
                speed: 0.13,
            },
            { type: 'patrol', axis: 'x', speed: 0.12 },
        ],
    },
    {
        id: 'hand',
        radius: 0.05,
        movement: [{ type: 'pointer', speed: 60 }],
    },
],
spawns: [
    { kind: 'hand', tick: 0, at: { x: 9, y: 12 } },
],
commands: [
    {
        id: 'feed',
        target: 'hand',
        cost: { counter: 'food', amount: 1 },
        effects: [{ type: 'spawn', side: 'first', kind: 'flake' }],
    },
    {
        id: 'net',
        target: 'fish',
        cost: { counter: 'nets', amount: 1 },
        effects: [
            { type: 'remove', side: 'first' },
            { type: 'add', counter: 'caught', amount: 1 },
        ],
    },
],
contacts: [
    {
        first: 'minnow',
        second: 'flake',
        effects: [
            { type: 'remove', side: 'second' },
            {
                type: 'become',
                side: 'first',
                kind: 'fullMinnow',
            },
        ],
    },
],
timers: [
    {
        at: 72,
        every: 72,
        effects: [{ type: 'add', counter: 'food', amount: 1 }],
    },
    {
        at: 120,
        every: 120,
        effects: [{ type: 'add', counter: 'nets', amount: 1 }],
    },
],
```

Look: Choose Food or Net under the picture, and tap the pond.

### 6. A way to win and lose

Lose any of the three and the pond is dead. Tags count a whole family at once: young minnows and full ones are all small. Keep all three for three minutes and you win.

```ts
outcomes: [
    {
        result: 'lost',
        when: {
            type: 'count',
            of: 'green',
            comparison: 'at-most',
            value: 0,
        },
    },
    {
        result: 'lost',
        when: {
            type: 'count',
            of: 'small',
            comparison: 'at-most',
            value: 0,
        },
    },
    {
        result: 'lost',
        when: {
            type: 'count',
            of: 'big',
            comparison: 'at-most',
            value: 0,
        },
    },
    {
        result: 'won',
        when: { type: 'tick', atLeast: 2160 },
    },
],
```

Look: This is the whole game. Leave it alone, and it nearly always dies.

## Make it your own

Each of these is one change to the finished game.

### Greedy pike

Full pike have young far more often. The good times get shorter and the famine deeper.

```ts
kinds: [
    // Changed: fullPike
    {
        id: 'fullPike',
        radius: 1,
        lifetime: 120,
        tags: ['fish', 'big'],
        movement: [{ type: 'patrol', axis: 'x', speed: 0.09 }],
        emitter: { kind: 'pikelet', cooldown: 80, chance: 0.9 },
        drops: [{ on: 'expire', kind: 'pike' }],
    },
],
```

### Nervous minnows

Minnows see a pike from twice as far, so they spend their day running instead of eating.

```ts
kinds: [
    // Changed: minnow
    {
        id: 'minnow',
        radius: 0.55,
        health: 6,
        tags: ['fish', 'small'],
        movement: [
            {
                type: 'flee',
                target: 'pike',
                range: 5,
                speed: 0.17,
            },
            {
                type: 'seek',
                target: 'flake',
                range: 8,
                speed: 0.19,
            },
            {
                type: 'seek',
                target: 'algae',
                range: 7,
                speed: 0.13,
            },
            { type: 'patrol', axis: 'x', speed: 0.12 },
        ],
    },
],
```

### A cold pond

Algae spread at half the speed. Everything above them has to get by with less.

```ts
kinds: [
    // Changed: algae
    {
        id: 'algae',
        radius: 0.75,
        tags: ['green'],
        emitter: {
            kind: 'spore',
            cooldown: 72,
            chance: 0.5,
            place: 'anywhere',
        },
    },
],
```

## The same idea in other games

- A meadow of grass, rabbits and foxes
- A town where shops, customers and thieves follow each other
- A garden where weeds take any bed that you leave empty

## Its files

- [spec.ts](https://raw.githubusercontent.com/pmark/web-game-dsl/main/demos/pond/spec.ts): All the rules
- [game.ts](https://raw.githubusercontent.com/pmark/web-game-dsl/main/demos/pond/game.ts): Pictures, sounds, the numbers on top and the two buttons
- [bot.ts](https://raw.githubusercontent.com/pmark/web-game-dsl/main/demos/pond/bot.ts): Players that test it, from idle to attentive
- [pond.test.ts](https://raw.githubusercontent.com/pmark/web-game-dsl/main/demos/pond/pond.test.ts): What must stay true

## Start your own

This makes a game folder from a copy of it:

```sh
git clone https://github.com/pmark/web-game-dsl.git
cd web-game-dsl
npm ci
npm run new -- ../my-game --from pond
cd ../my-game
npm install
npm run dev
```

https://pmark.github.io/web-game-dsl/llms.txt has the whole path, with what to check before you hand a game over.
