# Lambs Away

Guard your flock from saucers on a small round world, inspired by the 1981 arcade
game Defender. Fly far enough and you are back where you began.

- Hold and slide to fly. Near a saucer or a ram, you shoot straight ahead, the way you face.
- A saucer beams up a lamb and leaves with it. Shoot it, catch the lamb, and set it
  down on the grass. A long fall is the end of a lamb.
- A lamb that gets away comes back as a fast, angry ram.
- The beam pulls at everything near it: lambs, your ship and your shots.

[`spec.ts`](spec.ts) holds the rules, [`game.ts`](game.ts) the looks and sounds,
and [`bot.ts`](bot.ts) the players that test it. The scaffold draws it:

```sh
npm run scaffold:stage -- /tmp/lambs-away demos/lambs-away/game.ts
```

Open `/tmp/lambs-away/index.html` and press Start. Add `?autoplay` to watch the bot.

## What comes from what

| In the game | The rule |
| --- | --- |
| A world that goes round | `arena.loops` names the ship, and `hills` and `createTerrain` take `loops` too |
| Shooting the way you face | An `emitter` with a `velocity` that `turns` |
| The beam | A wide unseen circle that `launch`es what is in it with a negative speed |
| A lamb inside a saucer | The saucer `become`s `laden`, which drops a `lamb` on `defeat` and a `ram` on `expire` |
| Carrying lambs | A lamb `join`s the ship and `follow`s it. Touching the ground swaps it for a grazing one |
