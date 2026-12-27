# Wrong Foot

The dancing machines at this ball share one mind, and it learns how you move. Get the
guests out, inspired by the 1982 arcade game Robotron: 2084.

- Slide a thumb to walk. The bottle pops at machines that come close. Put a second thumb
  down to aim it yourself, faster and farther. Both work anywhere on the page, also in the
  space under the floor, and once you have used both, each side keeps its part. With keys, WASD walks and the arrows aim.
- The spotlight is where the machine thinks you will be in 0.8 seconds. Everyone dances
  there, and the music boxes play their notes at it.
- At first it only knows where you are. It learns while you play, and remembers from level
  to level.
- A gold ring means that it is sure of you. Turn the other way: the whole floor stumbles
  for two seconds, and everything is worth one times more until you are hit.
- Candles set waltzers alight, and fire spreads from one to the next. A cork that passes
  through a flame carries it along.
- Doormen can only be shoved, and show guests out. Winders turn guests into quick puppets.
- Everyone home safe mends a heart.

[`spec.ts`](spec.ts) holds the rules, [`mind.ts`](mind.ts) the machine that learns,
[`game.ts`](game.ts) the looks and sounds, and [`bot.ts`](bot.ts) the players that test
it. The scaffold draws it:

```sh
npm run scaffold:stage -- /tmp/wrong-foot demos/wrong-foot/game.ts
```

Open `/tmp/wrong-foot/index.html` and press Start. Add `?autoplay` to watch the bot.

## How it learns

[`createForesight`](../../docs/gamespec-reference.md#createforesight) is a real neural
network, though a tiny one, with 14 neurons. It starts with nothing learned, trains 30 times a
second on your last steps, the walls, the nearest danger and the nearest guest, and
never leaves the page. Shown a circle, it is right to within a fifth of its reach after a few
seconds, where a guess that you go straight on stays twice as far off.

The rules know nothing of it. They only have a `light` with `pointer` movement, and commands
that say how sure the machine is. So a replay needs only the points and orders.

## What comes from what

| In the game | The rule |
| --- | --- |
| Machines that cut you off | They `seek` the light, and you only up close |
| The whole floor stumbling | The light gets a status that carries an unseen `missed`. A `proximity` rule that reaches across the arena makes every machine `dizzy`, once |
| Fool a waltzer twice and it falls | `dizzy` takes 1 of its 2 health |
| Fire from candles, machines and corks | One rule: what is `hot` lights what is `flammable` |
| Aiming with a second thumb | A `spawn` with a `speed`, in a command that costs a cork. A timer brings the next one |
| Walking and shooting in one tick | The hero carries an unseen bottle that takes the second order |
| One heart for a bump, and then a moment of safety | Only a hero with the status `open` can be bumped. A bump takes it away, and what the bump carries gives it back after 1.3 seconds |

## What the bots say

The bots can tell that looking where you go matters. They can't tell whether a planned
feint beats dodging well, because the ones here turn so often that they fool the machine by
accident, two or three times a level. That needs people.
