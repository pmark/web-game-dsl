# Stunt Jet

A toy jet for small hands, in a world painted like a picture book. Slide a thumb up and the
afterburners fire. The jet is off the ground in under two seconds, the wheels fold in, and it flies on by itself around
an island while the thumb moves it left, right, up and down. Fly through 8 hoops, then bring it down on the airstrip.
Nothing in the air can hit you, but coming down with the stick pushed nearly all the way is a crash: the jet goes to pieces and burns.
Anything softer is a good landing, and whoever is still up at the end of the airstrip is set down gently.

## The camera

It does what Star Fox 64 does, seen from behind:

- **The jet goes anywhere on the screen,** and the camera goes along with only two thirds of the way. It leans a little when the jet turns.
- **Two crosshairs** show where the nose points, near and far. They turn yellow and close in when the jet is lined up with something, because a
  small child can't tell from behind how far away a star is.
- **At takeoff the jet pulls away** from the camera, which flies through its smoke and sees wider for a moment.

It changes only when nothing has to be caught. For the landing it goes around to one side, and there only up and down count.

The rules are flat: the arena is a window that flies along a course, and only the pictures
know the world. [`createRail`](../../src/gamespec/rail.ts) makes the things that come from far away.

| File | What it holds |
| --- | --- |
| [`spec.ts`](spec.ts) | The rules, and where hoops, stars and balloons come |
| [`course.ts`](course.ts) | The way from the airstrip around the island and back |
| [`game.ts`](game.ts) | Its name, its words and its island |
| [`models.ts`](models.ts) | The jet with its wheels, hoops, the airstrip, trees and houses as lists of plain shapes |
| [`bot.ts`](bot.ts) | The players that test it |

## Make another flight from it

The folder [`kit/`](kit) holds what every flight shares: takeoff, landing, camera, island and sounds.
[Stunt Jet Rescue](../stunt-jet-rescue/README.md) is a second flight made from it. A new one needs a way to fly, what to do there, and how that looks.

| File | What it holds |
| --- | --- |
| [`kit/plan.ts`](kit/plan.ts) | Makes the timetable from a list of corners: legs, stops, views, wheels and landing |
| [`kit/rules.ts`](kit/rules.ts) | The rules of every flight, to which each `Extra` adds its own |
| [`kit/trail.ts`](kit/trail.ts) | Hoops, stars and balloons along the way |
| [`kit/rescues.ts`](kit/rescues.ts) | Stops where the jet hovers until everyone is aboard |
| [`kit/stops.ts`](kit/stops.ts) | When a stop in the air begins and ends, whatever there is to do |
| [`kit/sea.ts`](kit/sea.ts) | A sea to dive into and leap out of, and the Big Leap for whoever dives deep first |
| [`kit/wild.ts`](kit/wild.ts) | Turtles that follow the jet, jellyfish that scatter them, ships in the way, and chicks in the sky |
| [`kit/island.ts`](kit/island.ts) | The island, with room for things of your own |
| [`kit/looks.ts`](kit/looks.ts) | The light of each level, sounds, and flat pictures for devices without 3D |
| [`kit/players.ts`](kit/players.ts) | The players that test a flight |

```sh
npm run scaffold:stage -- /tmp/stunt-jet demos/stunt-jet/game.ts
```

Open `/tmp/stunt-jet/index.html`. Add `?autoplay` to watch the bot, `?flat` for the flat
pictures, or `?3d` to force 3D on a computer without a graphics processor, where it is slow.

The shared pieces are [`flight.ts`](../../src/gamespec/flight.ts) and [`rail.ts`](../../src/gamespec/rail.ts). The guide's
[Fly the Star Fox way](../../docs/gamespec-authoring.md#fly-the-star-fox-way) says how to use them.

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
