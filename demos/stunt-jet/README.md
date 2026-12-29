# Stunt Jet

A toy jet for small hands. It flies on by itself around an island, and a thumb moves it on the
screen. The camera looks from behind, then from the side while the jet goes over its
own head, and then from straight above. Fly through 12 hoops to win. Nothing can hit you.

The rules are flat: the arena is a window that flies along a course, and only the pictures
know the world. So "up" can mean higher, or farther ahead, and the thumb does the same.

| File | What it holds |
| --- | --- |
| [`spec.ts`](spec.ts) | The rules, and where hoops, stars and balloons come |
| [`course.ts`](course.ts) | The way around the island, its loop, and when the view changes |
| [`game.ts`](game.ts) | The island, the light of each level, sounds, and flat pictures for devices without 3D |
| [`models.ts`](models.ts) | The jet, hoops, trees and houses as lists of plain shapes |
| [`bot.ts`](bot.ts) | The players that test it |

```sh
npm run scaffold:stage -- /tmp/stunt-jet demos/stunt-jet/game.ts
```

Open `/tmp/stunt-jet/index.html`. Add `?autoplay` to watch the bot, `?flat` for the flat
pictures, or `?3d` to force 3D on a computer without a graphics processor, where it is slow.

The shared piece is [`flight.ts`](../../src/gamespec/flight.ts). The guide's
[Fly through the world](../../docs/gamespec-authoring.md#fly-through-the-world) says how to use it.

## Is it easy enough, and not too easy?

`npm run trials -- stunt-jet 6` plays each of the three levels twice:

```text
idle         won 0, lost 6, stuck 0
circler      won 2, lost 4, stuck 0
slow         won 6, lost 0, stuck 0
ace          won 6, lost 0, stuck 0
```

`slow` goes only for hoops, sees the game half a second late and changes its mind less than
twice a second.
