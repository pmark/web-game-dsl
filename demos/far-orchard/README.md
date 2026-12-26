# Far Orchard

Fly low over the hills, tow fruit home and be back before dark. It is inspired by
the 1982 arcade game Gravitar.

- Hold and slide to fly. Let go and the engine stops, so you fall.
- Each fruit in a line is worth more than the last, and a long line is easier to hit.
- Spit knocks a fruit off the line. It isn't lost: it falls and rolls downhill.
- From level 2, a small moon pulls the ship, loose fruit, spit and your own shots
  toward it.

[`spec.ts`](spec.ts) holds the rules, [`game.ts`](game.ts) the looks and sounds,
and [`bot.ts`](bot.ts) the players that test it. The scaffold draws it:

```sh
npm run scaffold:stage -- /tmp/far-orchard demos/far-orchard/game.ts
```

Open `/tmp/far-orchard/index.html` and press Start. Add `?autoplay` to watch the bot.

## What comes from what

| In the game | The rule |
| --- | --- |
| Hills | `hills` and `createTerrain` make one line. `crust` turns it into still circles for the rules, and `land` draws it |
| Flying | `pilot` turns the thumb into orders for a command whose `launch` adds to the speed |
| The line of fruit | Touching ripe fruit makes it `join` the ship and `become` cargo, which has a `follow` with a `trail` |
| Fruit that is shot off | The cargo is removed, and a `windfall` with gravity appears in its place |
| The moon's pull | A wide unseen `well` that `launch`es what is in it with a negative speed |
| Hard landings | A contact with `speed: { above }`. It applies a status that `carries` one `knock`, so a crash hurts once and the next second is safe |
