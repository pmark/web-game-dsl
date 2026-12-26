# Yeti Airlift

Carry stranded hikers home before the storm, inspired by the 1982 game Choplifter.

- Hold and slide to fly. Come down gently, and hikers walk over and climb in.
- The doors close once four are in, though a fifth who jumps in with the fourth
  gets to stay. A full copter scores much more than four trips.
- Your rotor blows down. Snowballs that meet the wind drop, and one that lands on a
  yeti buries it for a while.
- Hikers who wait too long freeze into snowmen. The same wind blows them free.

[`spec.ts`](spec.ts) holds the rules, [`game.ts`](game.ts) the looks and sounds,
and [`bot.ts`](bot.ts) the players that test it. The scaffold draws it:

```sh
npm run scaffold:stage -- /tmp/yeti-airlift demos/yeti-airlift/game.ts
```

Open `/tmp/yeti-airlift/index.html` and press Start. Add `?autoplay` to watch the bot.

## What comes from what

| In the game | The rule |
| --- | --- |
| The rotor's wind | An `emitter` drops unseen `draft` puffs with gravity, and contacts say what wind does to each thing |
| Snowballs that drop | A puff makes a `snowball` `become` `slush`, which falls and buries what it hits |
| Hikers who walk to you | A `proximity` rule turns `waiting` into `walker`, whose `seek` keeps to the `x` axis while gravity holds it on the hill |
| Four seats | Climbing in only works in the state `room`. Four aboard change it to `full`, and unloading changes it back |
| Only gentle landings pick up | The contact has `speed: { atMost }`, and a hard landing has `speed: { above }` |
| Frozen hikers | `waiting` has a `lifetime` that drops a `snowman`, whose health the wind takes |
