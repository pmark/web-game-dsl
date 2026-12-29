# Stunt Jet

A toy jet for small hands, in a world painted like a picture book. Slide a thumb up and the
afterburners fire. The jet is off the ground in under two seconds, the wheels fold in, and it flies on by itself around
an island while the thumb moves it up and down. Fly through 8 hoops, then bring it down on the airstrip.
Nothing in the air can hit you, but coming down with the stick pushed all the way is a crash, and so is running out of airstrip.

## The camera

It is a three-quarter view, 50 degrees around from straight behind, with four ideas from Star Fox 64:

- **The jet only slides up and down.** From behind, a small child can't tell how far away a star is. Here the jet and all that
  it can reach are in one upright plane, so only the height has to be right.
- **Dots ahead of the jet** go through whatever it will hit, as the two sights in Star Fox do.
- **The camera goes along with only part of the way** up and down, so the jet moves on the screen.
- **At takeoff the jet pulls away** from the camera, which flies through its smoke and sees wider for a moment.

It changes only when nothing has to be caught: closer behind for takeoff and landing.

The rules are flat: the arena is a window that flies along a course, and only the pictures
know the world. The jet only moves up and down near the back of the window, so that there is time to see what comes.

| File | What it holds |
| --- | --- |
| [`spec.ts`](spec.ts) | The rules, and where hoops, stars and balloons come |
| [`course.ts`](course.ts) | The way from the airstrip around the island and back, and when the wheels and the view change |
| [`game.ts`](game.ts) | The island, the light of each level, sounds, and flat pictures for devices without 3D |
| [`models.ts`](models.ts) | The jet with its wheels, hoops, the airstrip, trees and houses as lists of plain shapes |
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
circler      won 0, lost 6, stuck 0
slow         won 6, lost 0, stuck 0
slam         won 0, lost 6, stuck 0
ace          won 6, lost 0, stuck 0
```

`slow` goes only for hoops, sees the game half a second late and changes its mind less than
twice a second.
