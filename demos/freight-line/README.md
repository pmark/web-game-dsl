# Freight Line

Stop a toy goods train that winds down through an autumn garden, inspired by the
1981 arcade game Centipede.

- Hold and slide anywhere to run. The squirrel throws acorns at whatever is above it.
- Hit a wagon and the train breaks in two there. What the wagon carried spills out:
  - Hay leaves a bale, and all the wagons behind it have to turn there.
  - Honey leaves a puddle that slows down whatever goes through it.
  - Fireworks take their neighbors with them, and set bales alight. A burning bale
    stops the next wagon.
- Wasps bounce around the lawn, and crows plant more pumpkins. Both can drop nuts,
  which let the squirrel throw three ways.
- At the bottom, a train turns and winds up again.

[`spec.ts`](spec.ts) holds the rules, [`game.ts`](game.ts) the looks and sounds,
and [`bot.ts`](bot.ts) the players that test it. The scaffold draws it:

```sh
npm run scaffold:stage -- /tmp/freight-line demos/freight-line/game.ts
```

Open `/tmp/freight-line/index.html` and press Start. Add `?autoplay` to watch the bot.

## What comes from what

| In the game | The rule |
| --- | --- |
| A train that winds down | Every wagon has the same `march`, and they come out of the tunnel one after another |
| Turning at pumpkins | `turns` in that rule names their tag |
| A train that breaks in two | Nothing more. The bale that a wagon leaves turns the wagons behind it |
| Cargo that spills | A `defeat` drops a bale, a puddle or a blast |
| Setting hay alight | The blast makes a bale `become` a burning one |
| Only throwing at what is above | A tall unseen `box` follows the squirrel with `axis: 'x'` and marks what it touches `aimed`, and the emitter waits for that with `near` |
| A fence that only wagons cross | A long `box` that pushes the squirrel and turns wasps back |
