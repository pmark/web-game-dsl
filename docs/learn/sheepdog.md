# How to make a game like Sheepdog

> Animals with minds of their own. You never move a sheep. You only frighten it. Getting twelve of them through one narrow gate is hard because of what each one wants, and no code moves the flock.

- Play it: https://pmark.github.io/web-game-dsl/sheepdog/
- The same lesson as a page, where each step can be played: https://pmark.github.io/web-game-dsl/learn/sheepdog/
- Source: https://github.com/pmark/web-game-dsl/tree/main/demos/sheepdog
- It runs at 12 ticks a second. Speeds are arena units per tick, and durations are ticks.

Each step runs by itself. The code is taken from the finished game, and after the last step you have all of its rules.

- An entry under `// Changed: …` takes the place of the one that it names. Every other entry is new.
- Counters and states are added to the ones that are there.
- Long lists of spawns are cut short. The files below have them all, and the order of the rules.

## Build it step by step

### 1. A dog in a field

The field is typed as a map, with one letter for each thing, and readMap turns it into places. The dog goes where you point. With route, it finds its own way around the hedge. A push keeps it out of the hedge.

From demos/sheepdog/spec.ts:

```ts
const field: MapSpec = {
    rows: [
        '......#....#......',
        '......#....#......',
        '......#..H.#......',
        '......#....#......',
        '......#....#......',
        '.....#......#.....',
        '#####........#####',
        '..................',
        '..................',
        '..................',
        '..................',
        '.......s..........',
        '...s.......s..s...',
        '...##.............',
        '...###............',
        '....#......s......',
        '....s.........s...',
        '.s................',
        '..........##......',
        '.....s...###...s..',
        '.........##.......',
        '..................',
        '...s.........s....',
        '..................',
        '.........D........',
        '..................',
    ],
    legend: {
        '.': null,
        '#': 'fence',
        H: 'pen',
        s: 'sheep',
        D: 'dog',
    },
};
```

```ts
arena: { width: 18, height: 26 },
seed: 1,
kinds: [
    { id: 'fence', radius: 0.5 },
    { id: 'pen', radius: 1.5 },
    {
        id: 'dog',
        radius: 0.7,
        movement: [{ type: 'pointer', speed: 0.5, route: true }],
    },
],
spawns: [
    { kind: 'fence', tick: 0, at: { x: 6.5, y: 0.5 } },
    { kind: 'fence', tick: 0, at: { x: 11.5, y: 0.5 } },
    // and 33 more of fence
    { kind: 'pen', tick: 0, at: { x: 9.5, y: 2.5 } },
    { kind: 'dog', tick: 0, at: { x: 9.5, y: 24.5 } },
],
contacts: [
    {
        first: 'dog',
        second: 'fence',
        effects: [{ type: 'push', side: 'first' }],
    },
],
```

Look: Drag on the field to run the dog. Point behind the hedge and it goes around.

### 2. Sheep that run from you

A sheep flees from a dog that comes near. Otherwise it drifts towards an unseen spot in the meadow, so none gets stuck in a corner. Sheep push each other apart, half each. That push is why they bunch up, spread out and jam.

```ts
kinds: [
    { id: 'meadow', radius: 0.1 },
    {
        id: 'sheep',
        radius: 0.62,
        movement: [
            {
                type: 'flee',
                target: 'dog',
                range: 3.6,
                speed: 0.24,
            },
            {
                type: 'seek',
                target: 'meadow',
                range: 40,
                speed: 0.025,
            },
        ],
    },
],
spawns: [
    { kind: 'sheep', tick: 0, at: { x: 7.5, y: 11.5 } },
    { kind: 'sheep', tick: 0, at: { x: 3.5, y: 12.5 } },
    // and 10 more of sheep
    { kind: 'meadow', tick: 0, at: { x: 9, y: 15 } },
],
contacts: [
    {
        first: 'sheep',
        second: 'fence',
        effects: [{ type: 'push', side: 'first' }],
    },
    {
        first: 'sheep',
        second: 'sheep',
        effects: [
            { type: 'push', side: 'first', share: 0.5 },
            { type: 'push', side: 'second', share: 0.5 },
        ],
    },
],
```

Look: Run straight at the flock and it splits. Come from behind, slowly, and it moves as one.

### 3. A pen to fill

A sheep that touches the pen becomes another kind, which stays in and fears nothing. That one effect is what keeps it safe, because every other rule is about sheep. The game is won when no sheep are left outside.

```ts
counters: { penned: 0 },
kinds: [
    {
        id: 'penned',
        radius: 0.5,
        movement: [
            {
                type: 'seek',
                target: 'pen',
                range: 40,
                speed: 0.1,
            },
        ],
    },
],
contacts: [
    {
        first: 'pen',
        second: 'sheep',
        effects: [
            {
                type: 'become',
                side: 'second',
                kind: 'penned',
            },
            { type: 'add', counter: 'penned', amount: 1 },
        ],
    },
    {
        first: 'penned',
        second: 'fence',
        effects: [{ type: 'push', side: 'first' }],
    },
    {
        first: 'penned',
        second: 'penned',
        effects: [
            { type: 'push', side: 'first', share: 0.5 },
            { type: 'push', side: 'second', share: 0.5 },
        ],
    },
],
outcomes: [
    {
        result: 'won',
        when: {
            type: 'count',
            of: 'sheep',
            comparison: 'at-most',
            value: 0,
        },
    },
],
```

Look: Push too many at once and they jam in the gate.

### 4. Wolves that take stragglers

Wolves go for the nearest sheep, find their way around the hedge, and run from the dog. Nothing tells them to pick stragglers. The sheep far from you are the ones a wolf can reach.

```ts
counters: { eaten: 0 },
kinds: [
    // Changed: sheep
    {
        id: 'sheep',
        radius: 0.62,
        movement: [
            {
                type: 'flee',
                target: 'dog',
                range: 3.6,
                speed: 0.24,
            },
            {
                type: 'flee',
                target: 'wolf',
                range: 3,
                speed: 0.15,
            },
            {
                type: 'seek',
                target: 'meadow',
                range: 40,
                speed: 0.025,
            },
        ],
    },
    {
        id: 'wolf',
        radius: 0.75,
        movement: [
            {
                type: 'flee',
                target: 'dog',
                range: 2.6,
                speed: 0.26,
            },
            {
                type: 'seek',
                target: 'sheep',
                range: 40,
                speed: 0.19,
                route: true,
            },
        ],
    },
],
spawns: [
    { kind: 'wolf', tick: 180, at: { x: 0.8, y: 20 } },
    { kind: 'wolf', tick: 300, at: { x: 17.2, y: 10 } },
    // and 11 more of wolf
],
contacts: [
    {
        first: 'wolf',
        second: 'sheep',
        effects: [
            { type: 'remove', side: 'second' },
            { type: 'add', counter: 'eaten', amount: 1 },
            { type: 'remove', side: 'first' },
        ],
    },
    {
        first: 'dog',
        second: 'wolf',
        effects: [{ type: 'remove', side: 'second' }],
    },
    {
        first: 'wolf',
        second: 'fence',
        effects: [{ type: 'push', side: 'first' }],
    },
],
outcomes: [
    {
        result: 'lost',
        when: {
            type: 'counter',
            counter: 'eaten',
            comparison: 'at-least',
            value: 4,
        },
    },
],
```

Look: Now you have two jobs, and they pull you to opposite ends of the field.

### 5. A bark

The button gives the dog a status for a moment. The status has the tag loud, and sheep and wolves both flee from anything loud, from far away. A bark saves a sheep and scatters the flock, with no rule for either.

```ts
counters: { barks: 2 },
statuses: [
    { id: 'barking', duration: 10, tags: ['loud'] },
],
kinds: [
    // Changed: sheep
    {
        id: 'sheep',
        radius: 0.62,
        movement: [
            {
                type: 'flee',
                target: 'loud',
                range: 7,
                speed: 0.34,
            },
            {
                type: 'flee',
                target: 'dog',
                range: 3.6,
                speed: 0.24,
            },
            {
                type: 'flee',
                target: 'wolf',
                range: 3,
                speed: 0.15,
            },
            {
                type: 'seek',
                target: 'meadow',
                range: 40,
                speed: 0.025,
            },
        ],
    },
    // Changed: wolf
    {
        id: 'wolf',
        radius: 0.75,
        movement: [
            {
                type: 'flee',
                target: 'loud',
                range: 10,
                speed: 0.42,
            },
            {
                type: 'flee',
                target: 'dog',
                range: 2.6,
                speed: 0.26,
            },
            {
                type: 'seek',
                target: 'sheep',
                range: 40,
                speed: 0.19,
                route: true,
            },
        ],
    },
],
commands: [
    {
        id: 'bark',
        target: 'dog',
        cost: { counter: 'barks', amount: 1 },
        effects: [
            {
                type: 'apply',
                side: 'first',
                status: 'barking',
            },
        ],
    },
],
timers: [
    {
        at: 240,
        every: 240,
        effects: [{ type: 'add', counter: 'barks', amount: 1 }],
    },
],
outcomes: [
    {
        result: 'lost',
        when: { type: 'tick', atLeast: 1800 },
    },
],
```

Look: Press Bark near the gate, and see why that was a bad idea.

## Make it your own

Each of these is one change to the finished game.

### Sheep that keep close

A calm sheep also goes to the nearest other sheep. The flock is easier to move, and harder to get through the gate.

```ts
kinds: [
    // Changed: sheep
    {
        id: 'sheep',
        radius: 0.62,
        movement: [
            {
                type: 'flee',
                target: 'loud',
                range: 7,
                speed: 0.34,
            },
            {
                type: 'flee',
                target: 'dog',
                range: 3.6,
                speed: 0.24,
            },
            {
                type: 'flee',
                target: 'wolf',
                range: 3,
                speed: 0.15,
            },
            {
                type: 'seek',
                target: 'sheep',
                range: 9,
                speed: 0.06,
            },
            {
                type: 'seek',
                target: 'meadow',
                range: 40,
                speed: 0.025,
            },
        ],
    },
],
```

### Bold wolves

Wolves only run once the dog is almost on them.

```ts
kinds: [
    // Changed: wolf
    {
        id: 'wolf',
        radius: 0.75,
        movement: [
            {
                type: 'flee',
                target: 'loud',
                range: 10,
                speed: 0.42,
            },
            {
                type: 'flee',
                target: 'dog',
                range: 1.9,
                speed: 0.26,
            },
            {
                type: 'seek',
                target: 'sheep',
                range: 40,
                speed: 0.19,
                route: true,
            },
        ],
    },
],
```

### A tired dog

The dog is half as fast. You have to think about where to stand.

```ts
kinds: [
    // Changed: dog
    {
        id: 'dog',
        radius: 0.7,
        movement: [{ type: 'pointer', speed: 0.25, route: true }],
    },
],
```

## The same idea in other games

- Fireflies to herd into a jar while bats hunt them
- A teacher who gets a class through a museum
- Leaves to blow into a heap, with a wind of your own

## Its files

- [spec.ts](https://raw.githubusercontent.com/pmark/web-game-dsl/main/demos/sheepdog/spec.ts): All the rules, and the field as a map
- [game.ts](https://raw.githubusercontent.com/pmark/web-game-dsl/main/demos/sheepdog/game.ts): Pictures, sounds, the button and the levels
- [bot.ts](https://raw.githubusercontent.com/pmark/web-game-dsl/main/demos/sheepdog/bot.ts): Players that test it: one chases, one herds and one also guards
- [sheepdog.test.ts](https://raw.githubusercontent.com/pmark/web-game-dsl/main/demos/sheepdog/sheepdog.test.ts): What must stay true

## Start your own

This makes a game folder from a copy of it:

```sh
git clone https://github.com/pmark/web-game-dsl.git
cd web-game-dsl
npm ci
npm run new -- ../my-game --from sheepdog
cd ../my-game
npm install
npm run dev
```

https://pmark.github.io/web-game-dsl/llms.txt has the whole path, with what to check before you hand a game over.
