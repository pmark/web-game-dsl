# How to make a game like Sheepdog 3D

> The same rules, drawn in 3D. The rules, the sounds, the button and the bots are the flat game’s, and not a line of them changed. A 3D game is a flat game with models, a camera and a place around it. So make the flat one first, while changes are still quick.

- Play it: https://pmark.github.io/web-game-dsl/sheepdog-3d/
- The same lesson as a page, where each step can be played: https://pmark.github.io/web-game-dsl/learn/sheepdog-3d/
- Source: https://github.com/pmark/web-game-dsl/tree/main/demos/sheepdog-3d
- It runs at 12 ticks a second. Speeds are arena units per tick, and durations are ticks.

Each step runs by itself. After the last one you have the whole game.

## Build it step by step

### 1. Start with the flat game

Here is Sheepdog as it was. The 3D game takes its whole definition, and replaces the title and the picture. Every step from here only changes how it looks.

From demos/sheepdog-3d/game.ts:

```ts
export const game: GameDefinition = {
    ...flat,
    title: 'Sheepdog 3D',
    scene3d: (canvas, force) => createScene3D(canvas, options, force),
};
```

Look: Get to know the rules here. They stay the same to the end.

### 2. A model for each kind

A model is a list of plain shapes: balls, pillars and boxes, with a color, a place and a size. Forward comes first, then left, then up. Legs stride from a hinge as it walks. There are no files to load, so an agent can write one.

From demos/sheepdog-3d/models.ts:

```ts
const sheep: Model = {
    heads: true,
    shadow: 1.7,
    parts: [
        ...legs('#33302e', [0.7, 0.5, 0.45], 0.16, 1.2),
        {
            shape: 'ball',
            color: '#fbf7ec',
            at: [-0.05, 0, 0.8],
            size: [1.5, 1.15, 1],
        },
        {
            shape: 'ball',
            color: '#e9e1cd',
            at: [0.4, 0, 1.15],
            size: [0.6, 0.6, 0.5],
        },
        {
            shape: 'ball',
            color: '#33302e',
            at: [0.78, 0, 0.98],
            size: [0.6, 0.42, 0.44],
        },
        {
            shape: 'ball',
            color: '#33302e',
            at: [0.62, 0.3, 1.05],
            size: [0.2, 0.36, 0.14],
        },
        {
            shape: 'ball',
            color: '#33302e',
            at: [0.62, -0.3, 1.05],
            size: [0.2, 0.36, 0.14],
        },
    ],
};
```

Look: The dog and the wolf are one shape in two coats.

### 3. A camera that follows

The camera stays behind and above the dog, and looks a little ahead of it. The page turns your thumb with the camera, so up is always up the screen. A steep view shows more of the field, and a low one is more exciting.

From demos/sheepdog-3d/game.ts:

```ts
camera: { follows: 'dog', distance: 27, pitch: 50, ahead: 4, wide: 20 },
```

Look: Slide on the picture like on a joystick.

### 4. A place around it

The setting has light, haze, land with a height for every spot, and trees and tufts as props. The hills rise only outside the field. The rules know nothing about height, so a hill in the middle would look like something it isn’t.

From demos/sheepdog-3d/game.ts:

```ts
return {
    haze: '#cfe6df',
    light: '#fff1cf',
    shade: '#8fa6b8',
    land: {
        height: (at) => {
            const far = Math.min(1, outside(at) / 12);
            return 3.5 * far * far * (3 - 2 * far);
        },
        color: (high, { x, y }) =>
            high > 0.3
                ? '#7aa650'
                : (Math.floor(x / 3) + Math.floor(y / 3)) % 2
                  ? '#8dbb5e'
                  : '#86b35a',
    },
    props: [
        // Not where they would hide the field from the camera.
        {
            parts: tree,
            at: scatter(70, (at) => outside(at) > 2.5 && at.y < height - 2),
        },
        { parts: tuft, at: scatter(90, (at) => outside(at) < 1) },
    ],
};
```

Look: The same field, but now it is somewhere.

### 5. Arrows for what is out of sight

A flat game shows the whole field. A camera hides most of it, so danger could come unseen. An arrow at the edge points at every wolf that you can’t see. The bark gets a look of its own.

From demos/sheepdog-3d/game.ts:

```ts
export const options: Scene3DOptions = {
    camera: { follows: 'dog', distance: 27, pitch: 50, ahead: 4, wide: 20 },
    models,
    statuses,
    arrows: { wolf: '#ff5a3c' },
    setting: settingOf,
};
```

Look: This is the whole game.

## Make it your own

Each of these is one change to the finished game.

### Down in the grass

A lower camera, closer to the dog. It is more exciting, and much harder to herd.

```ts
camera: {
    follows: 'dog',
    distance: 17,
    pitch: 26,
    ahead: 4,
    wide: 20,
},
```

### From high up

Almost straight down. You see everything, as in the flat game.

```ts
camera: {
    follows: 'dog',
    distance: 44,
    pitch: 76,
    ahead: 4,
    wide: 20,
},
```

## The same idea in other games

- Any flat game here, with a model for each kind
- A boat that tows a raft down a canyon
- A toy car on a kitchen table

## Its files

- [game.ts](https://raw.githubusercontent.com/pmark/web-game-dsl/main/demos/sheepdog-3d/game.ts): The hills, the trees, the camera and the arrows
- [models.ts](https://raw.githubusercontent.com/pmark/web-game-dsl/main/demos/sheepdog-3d/models.ts): Each kind as a list of plain shapes
- [sheepdog-3d.test.ts](https://raw.githubusercontent.com/pmark/web-game-dsl/main/demos/sheepdog-3d/sheepdog-3d.test.ts): That everything else is still the flat game’s

## Start your own

This makes a game folder from a copy of it:

```sh
git clone https://github.com/pmark/web-game-dsl.git
cd web-game-dsl
npm ci
npm run new -- ../my-game --from sheepdog-3d
cd ../my-game
npm install
npm run dev
```

https://pmark.github.io/web-game-dsl/llms.txt has the whole path, with what to check before you hand a game over.
