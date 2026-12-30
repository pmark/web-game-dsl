# How to make a game like Star Tug

> A whole game played with one gesture. Pull back, let go and watch. One flick is the only thing you can do, so everything else has to make you think about where to send it.

- Play it: https://pmark.github.io/web-game-dsl/star-tug/
- The same lesson as a page, where each step can be played: https://pmark.github.io/web-game-dsl/learn/star-tug/
- Source: https://github.com/pmark/web-game-dsl/tree/main/demos/star-tug
- It runs at 12 ticks a second. Speeds are arena units per tick, and durations are ticks.

Each step runs by itself. The code is taken from the finished game, and after the last step you have all of its rules.

- An entry under `// Changed: …` takes the place of the one that it names. Every other entry is new.
- Counters and states are added to the ones that are there.
- Long lists of spawns are cut short. The files below have them all, and the order of the rules.

## Build it step by step

### 1. Pull back and let go

The flick is a command that launches the tug the way you aimed. Friction slows it down, and it bounces off the edge. Two states take turns: you can only aim when nothing is moving.

```ts
arena: { width: 18, height: 26 },
states: ['aim', 'roll'],
kinds: [
    {
        id: 'tug',
        radius: 0.9,
        edge: 'bounce',
        friction: 0.05,
    },
],
spawns: [
    { kind: 'tug', tick: 0, at: { x: 9, y: 21.5 } },
],
commands: [
    {
        id: 'flick',
        target: 'tug',
        state: 'aim',
        effects: [{ type: 'launch', side: 'first', speed: 1.5 }],
    },
],
transitions: [
    {
        from: 'aim',
        to: 'roll',
        when: {
            type: 'count',
            of: 'launched',
            comparison: 'at-least',
            value: 1,
        },
    },
    {
        from: 'roll',
        to: 'aim',
        when: {
            type: 'count',
            of: 'launched',
            comparison: 'at-most',
            value: 0,
        },
    },
],
outcomes: [
    {
        result: 'lost',
        when: {
            type: 'count',
            of: 'tug',
            comparison: 'at-most',
            value: 0,
        },
    },
],
```

Look: Press anywhere on the picture, pull back and let go.

### 2. Rocks in the way

A rock has two effects on the tug. The bounce turns it around and the push moves it out, so it never sticks in the rock.

```ts
kinds: [
    { id: 'rock', radius: 1.3 },
],
spawns: [
    { kind: 'rock', tick: 0, at: { x: 5, y: 9.5 } },
    { kind: 'rock', tick: 0, at: { x: 13, y: 9.5 } },
],
contacts: [
    {
        first: 'rock',
        second: 'tug',
        effects: [
            { type: 'bounce', side: 'second' },
            { type: 'push', side: 'second' },
        ],
    },
],
```

Look: A bank shot off a rock can go where a straight one can’t.

### 3. Crates that line up

A touch makes the crate join the tug and become a towed crate. A towed one follows with a trail: it takes the path of the one in front of it, like the cars of a train.

```ts
kinds: [
    { id: 'crate', radius: 0.6 },
    {
        id: 'towed',
        radius: 0.6,
        movement: [
            {
                type: 'follow',
                distance: 1.4,
                speed: 1.4,
                trail: true,
            },
        ],
    },
],
spawns: [
    { kind: 'crate', tick: 0, at: { x: 3, y: 17 } },
    { kind: 'crate', tick: 0, at: { x: 15, y: 17 } },
    // and 7 more of crate
],
contacts: [
    {
        first: 'tug',
        second: 'crate',
        effects: [
            { type: 'join', side: 'second' },
            {
                type: 'become',
                side: 'second',
                kind: 'towed',
            },
        ],
    },
],
```

Look: Pick up several and watch how wide the line swings when you turn.

### 4. A dock that pays for long lines

The dock takes the crates one by one. Each adds 1 to the tow, and then 10 times the tow to the score. The first is worth 10 and the fifth is worth 50. This one line of code is why you stay out for one more crate.

```ts
counters: { score: 0, tow: 0 },
kinds: [
    { id: 'dock', radius: 2.2 },
],
spawns: [
    { kind: 'dock', tick: 0, at: { x: 9, y: 21.5 } },
],
contacts: [
    // Changed: tug and crate
    {
        first: 'tug',
        second: 'crate',
        effects: [
            { type: 'join', side: 'second' },
            {
                type: 'become',
                side: 'second',
                kind: 'towed',
            },
            { type: 'set', counter: 'tow', to: 0 },
        ],
    },
    {
        first: 'dock',
        second: 'towed',
        effects: [
            { type: 'remove', side: 'second' },
            { type: 'add', counter: 'tow', amount: 1 },
            {
                type: 'add',
                counter: 'score',
                amount: 10,
                times: 'tow',
            },
        ],
    },
],
outcomes: [
    {
        result: 'won',
        when: {
            type: 'counter',
            counter: 'score',
            comparison: 'at-least',
            value: 150,
        },
    },
],
```

Look: Five crates in one line make 150 points. Five trips make 50.

### 5. Saws that cut the line

A saw removes a towed crate and puts a loose one in its place. It never hurts the tug. A long line takes longer to pass, so the danger grows with the reward, and no rule says so.

```ts
kinds: [
    {
        id: 'saw',
        radius: 0.9,
        movement: [{ type: 'patrol', axis: 'x', speed: 0.16 }],
    },
],
spawns: [
    { kind: 'saw', tick: 0, at: { x: 3, y: 14.5 } },
    { kind: 'saw', tick: 0, at: { x: 14, y: 5 } },
],
contacts: [
    {
        first: 'saw',
        second: 'towed',
        effects: [
            { type: 'remove', side: 'second' },
            {
                type: 'spawn',
                side: 'second',
                kind: 'crate',
            },
        ],
    },
],
```

Look: Wait for a saw to go by before you let go.

### 6. Nine flicks

Each flick now costs fuel. Out of fuel, the game goes to a third state, where a timer waits for the line to dock before it takes the tug away. Losing is only the absence of a tug.

```ts
counters: { fuel: 9 },
states: ['dry'],
commands: [
    // Changed: flick
    {
        id: 'flick',
        target: 'tug',
        state: 'aim',
        cost: { counter: 'fuel', amount: 1 },
        effects: [{ type: 'launch', side: 'first', speed: 1.5 }],
    },
],
timers: [
    {
        state: 'dry',
        at: 18,
        target: 'tug',
        effects: [{ type: 'remove', side: 'first' }],
    },
],
transitions: [
    {
        from: 'aim',
        to: 'dry',
        when: {
            type: 'counter',
            counter: 'fuel',
            comparison: 'at-most',
            value: 0,
        },
    },
],
```

Look: This is the whole game. The last flick can still win it.

## Make it your own

Each of these is one change to the finished game.

### On ice

The tug slides more than twice as far, off the walls and back again.

```ts
kinds: [
    // Changed: tug
    {
        id: 'tug',
        radius: 0.9,
        edge: 'bounce',
        friction: 0.02,
    },
],
```

### Saws that mean it

A saw now destroys the tug as well. Without a tug, the game is lost.

```ts
contacts: [
    {
        first: 'saw',
        second: 'tug',
        effects: [{ type: 'remove', side: 'second' }],
    },
],
```

### Fast saws

Twice the speed. Timing matters more than aim.

```ts
kinds: [
    // Changed: saw
    {
        id: 'saw',
        radius: 0.9,
        movement: [{ type: 'patrol', axis: 'x', speed: 0.34 }],
    },
],
```

## The same idea in other games

- Curling, where a stone pushes others off the mark
- A frog that collects a line of tadpoles, one jump at a time
- Golf in a kitchen, with a pea and a running tap

## Its files

- [game.ts](https://raw.githubusercontent.com/pmark/web-game-dsl/main/demos/star-tug/game.ts): Everything: the rules, the flick, the fuel tube and the pictures
- [star-tug.test.ts](https://raw.githubusercontent.com/pmark/web-game-dsl/main/demos/star-tug/star-tug.test.ts): That one long line wins, and that five short trips lose

## Start your own

This makes a game folder from a copy of it:

```sh
git clone https://github.com/pmark/web-game-dsl.git
cd web-game-dsl
npm ci
npm run new -- ../my-game --from star-tug
cd ../my-game
npm install
npm run dev
```

https://pmark.github.io/web-game-dsl/llms.txt has the whole path, with what to check before you hand a game over.
