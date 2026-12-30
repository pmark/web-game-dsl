# How to make a game like Map Sketch

> A map typed as text, that anyone can change. The level is a drawing made of letters. A child can change it, and so can an agent, which can read it back and be told what is wrong with it. The rules never mention a place.

- Play it: https://pmark.github.io/web-game-dsl/map-sketch/
- The same lesson as a page, where each step can be played: https://pmark.github.io/web-game-dsl/learn/map-sketch/
- Source: https://github.com/pmark/web-game-dsl/tree/main/demos/map-sketch
- It runs at 12 ticks a second. Speeds are arena units per tick, and durations are ticks.

Each step runs by itself. The code is taken from the finished game, and after the last step you have all of its rules.

- An entry under `// Changed: …` takes the place of the one that it names. Every other entry is new.
- Counters and states are added to the ones that are there.
- Long lists of spawns are cut short. The files below have them all, and the order of the rules.

## Build it step by step

### 1. Letters become a place

Each row is a line of text, and the legend says what each letter is. readMap gives back the size of the arena and a list of what stands where. The hero is one of the letters. A push keeps it out of the walls.

From demos/map-sketch/game.ts:

```ts
export const legend = {
    '.': null,
    '#': 'wall',
    '~': 'bog',
    '^': 'fire',
    P: 'hero',
    b: 'beetle',
    g: 'gem',
} as const satisfies MapSpec['legend'];
```

From demos/map-sketch/game.ts:

```ts
export const rows = [
    '################',
    '#g....#...~~..g#',
    '#.....#...~~...#',
    '#..#..#..b.....#',
    '#..#.....####..#',
    '#..#......g.#..#',
    '#..####..#..#..#',
    '#.....#..####..#',
    '#.b...#........#',
    '#.....###.^^^.##',
    '####........b..#',
    '#...~~~........#',
    '#.g.~~~~..###..#',
    '#...~~~~..#g...#',
    '#.........###..#',
    '#..##..........#',
    '#..#g..^^......#',
    '#..##.....b....#',
    '#..............#',
    '#......P.......#',
    '################',
];
```

From demos/map-sketch/game.ts:

```ts
const { arena, spawns, at } = readMap({ rows: drawing, legend });
```

```ts
arena: { width: 16, height: 21 },
kinds: [
    { id: 'wall', radius: 0.5 },
    {
        id: 'hero',
        radius: 0.38,
        tags: ['walker'],
        movement: [{ type: 'pointer', speed: 0.36 }],
    },
],
spawns: [
    { kind: 'wall', tick: 0, at: { x: 0.5, y: 0.5 } },
    { kind: 'wall', tick: 0, at: { x: 1.5, y: 0.5 } },
    // and 110 more of wall
    { kind: 'hero', tick: 0, at: { x: 7.5, y: 19.5 } },
],
contacts: [
    {
        first: 'walker',
        second: 'walker',
        effects: [
            { type: 'push', side: 'first', share: 0.5 },
            { type: 'push', side: 'second', share: 0.5 },
        ],
    },
    {
        first: 'walker',
        second: 'wall',
        effects: [{ type: 'push', side: 'first' }],
    },
],
```

Look: Compare the picture with the text. # is a wall and P is you.

### 2. Gems to collect

The counter starts at however many g’s the map has, and the game is won at 0. So a new map needs no other change.

```ts
counters: { gems: 6 },
kinds: [
    { id: 'gem', radius: 0.35 },
],
spawns: [
    { kind: 'gem', tick: 0, at: { x: 1.5, y: 1.5 } },
    { kind: 'gem', tick: 0, at: { x: 14.5, y: 1.5 } },
    // and 4 more of gem
],
contacts: [
    {
        first: 'hero',
        second: 'gem',
        effects: [
            { type: 'remove', side: 'second' },
            { type: 'add', counter: 'gems', amount: -1 },
        ],
    },
],
outcomes: [
    {
        result: 'won',
        when: {
            type: 'counter',
            counter: 'gems',
            comparison: 'at-most',
            value: 0,
        },
    },
],
```

Look: Collect them all.

### 3. Beetles that chase you

A beetle comes for you when you are near. It gets one bite, which costs a heart. You and the beetles share the tag walker, so the rules for walls are already there.

```ts
counters: { hearts: 3 },
kinds: [
    {
        id: 'beetle',
        radius: 0.38,
        health: 2,
        tags: ['walker'],
        movement: [
            {
                type: 'seek',
                target: 'hero',
                range: 6,
                speed: 0.17,
            },
        ],
    },
],
spawns: [
    { kind: 'beetle', tick: 0, at: { x: 9.5, y: 3.5 } },
    { kind: 'beetle', tick: 0, at: { x: 2.5, y: 8.5 } },
    // and 2 more of beetle
],
contacts: [
    {
        first: 'hero',
        second: 'beetle',
        effects: [
            { type: 'add', counter: 'hearts', amount: -1 },
            { type: 'remove', side: 'second' },
        ],
    },
],
outcomes: [
    {
        result: 'lost',
        when: {
            type: 'counter',
            counter: 'hearts',
            comparison: 'at-most',
            value: 0,
        },
    },
],
```

Look: Beetles don’t find their way around walls. Use that.

### 4. Bogs that slow everyone

A bog applies a status for as long as a walker stands in it. It says walker, so it slows the beetles as much as you.

```ts
statuses: [
    { id: 'stuck', duration: 2, speed: 0.35 },
],
kinds: [
    { id: 'bog', radius: 0.5 },
],
spawns: [
    { kind: 'bog', tick: 0, at: { x: 10.5, y: 1.5 } },
    { kind: 'bog', tick: 0, at: { x: 11.5, y: 1.5 } },
    // and 13 more of bog
],
contacts: [
    {
        first: 'walker',
        second: 'bog',
        effects: [
            {
                type: 'apply',
                side: 'first',
                status: 'stuck',
            },
        ],
    },
],
```

Look: Cross at the edge, and let them wade through the middle.

### 5. Fire that burns everyone

Fire hurts any walker, too. Beetles only look at you, so you can lead them through it.

```ts
statuses: [
    {
        id: 'burning',
        duration: 36,
        speed: 1.3,
        damage: { amount: 1, every: 12 },
    },
],
kinds: [
    { id: 'fire', radius: 0.4 },
],
spawns: [
    { kind: 'fire', tick: 0, at: { x: 10.5, y: 9.5 } },
    { kind: 'fire', tick: 0, at: { x: 11.5, y: 9.5 } },
    // and 3 more of fire
],
contacts: [
    {
        first: 'walker',
        second: 'fire',
        effects: [
            {
                type: 'apply',
                side: 'first',
                status: 'burning',
            },
        ],
    },
    {
        first: 'hero',
        second: 'fire',
        effects: [
            { type: 'add', counter: 'hearts', amount: -1 },
            { type: 'remove', side: 'second' },
        ],
    },
],
```

Look: This is the whole game.

### 6. Let an agent read the map back

describeMap says in words what a map holds and what can’t be reached from the start. That is how an agent checks a level that it can’t see. A row that is too long or a letter without a meaning is an error that says where.

From What it says:

```ts
16 wide, 21 high
. floor: 193
# wall: 112
~ bog: 15
^ fire: 5, (10,9) 13 steps, (11,9) 14 steps, (12,9) 15 steps, (7,16) 3 steps, (8,16) 4 steps
P hero: 1
b beetle: 4, (9,3) 20 steps, (2,8) 16 steps, (12,10) 14 steps, (10,17) 5 steps
g gem: 6, (1,1) 24 steps, (14,1) 25 steps, (10,5) 19 steps, (2,12) 12 steps, (11,13) 14 steps, (4,16) 6 steps
```

Look: Wall in a gem in the game’s own map editor, and it says so.

## Make it your own

Each of these is one change to the finished game.

### Another map

The same rules in a hall with a bog down the middle. Only the text is new.

```ts
################
#..g........g..#
#..............#
#..##..~~..##..#
#..##..~~..##..#
#......~~......#
#.b....~~....b.#
#..##..~~..##..#
#..##..~~..##..#
#......~~......#
#^^^^......^^^^#
#......gg......#
#^^^^......^^^^#
#..............#
#..##..b...##..#
#..##......##..#
#..............#
#.g..........g.#
#..............#
#......P.......#
################
```

### Clever beetles

They see you from anywhere, and find their way around walls.

```ts
kinds: [
    // Changed: beetle
    {
        id: 'beetle',
        radius: 0.38,
        health: 2,
        tags: ['walker'],
        movement: [
            {
                type: 'seek',
                target: 'hero',
                range: 40,
                speed: 0.17,
                route: true,
            },
        ],
    },
],
```

### Fire that is catching

Whatever burns is hot, and sets fire to any walker that it touches. One burning beetle can light the next.

```ts
statuses: [
    // Changed: burning
    {
        id: 'burning',
        duration: 36,
        speed: 1.3,
        damage: { amount: 1, every: 12 },
        tags: ['hot'],
    },
],
contacts: [
    {
        first: 'hot',
        second: 'walker',
        effects: [
            {
                type: 'apply',
                side: 'second',
                status: 'burning',
            },
        ],
    },
],
```

## The same idea in other games

- A mouse in a pantry that somebody drew at breakfast
- A level a day, typed into a chat
- A museum at night, with guards for beetles

## Its files

- [game.ts](https://raw.githubusercontent.com/pmark/web-game-dsl/main/demos/map-sketch/game.ts): The map, what each letter means, and all the rules
- [art.ts](https://raw.githubusercontent.com/pmark/web-game-dsl/main/demos/map-sketch/art.ts): Draws it
- [main.ts](https://raw.githubusercontent.com/pmark/web-game-dsl/main/demos/map-sketch/main.ts): The page, with a map that you can edit while you play
- [map-sketch.test.ts](https://raw.githubusercontent.com/pmark/web-game-dsl/main/demos/map-sketch/map-sketch.test.ts): What must stay true

## Start your own

Its page is made by hand, so `--from map-sketch` isn't possible. Start from `sheepdog`, and bring over the rules that you want:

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
