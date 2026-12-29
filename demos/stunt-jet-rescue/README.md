# Stunt Jet Rescue

People have fallen into the sea. Fly through hoops, dive under the waves and leap out again. Twice on the way the jet stops in the air and grows
rotors, and the camera looks down. Hold the ring on the rope over someone for a moment and they are aboard. When nobody waits any more, the jet
flies on by itself. The village stands at the airstrip and waves.

There is no button. One kind turns into another: `jetWet` in the water, `jetHover` at a stop, and `jetDown` to land. A stop lasts at most four
seconds for each person, and whoever is left behind waits for the next flight. Three of the six people are enough in the first level, then four, then five.

| File | What it holds |
| --- | --- |
| [`spec.ts`](spec.ts) | Where the people are, how many to bring home, and which hoops are under water |
| [`course.ts`](course.ts) | The way around the island at the height of the waves, and where it stops |
| [`game.ts`](game.ts) | The reef, the waving village, and how everything looks |
| [`models.ts`](models.ts) | People, coral, a wreck and whales as lists of plain shapes |
| [`bot.ts`](bot.ts) | The players that test it |

Everything else comes from the [kit of Stunt Jet](../stunt-jet/README.md#make-another-flight-from-it).

```sh
npm run scaffold:stage -- /tmp/stunt-jet-rescue demos/stunt-jet-rescue/game.ts
```

`npm run trials -- stunt-jet-rescue 6` plays each of the three levels twice:

```text
idle         won 0, lost 6, stuck 0
circler      won 0, lost 6, stuck 0
slow         won 6, lost 0, stuck 0
slam         won 0, lost 6, stuck 0
ace          won 6, lost 0, stuck 0
hoops        won 0, lost 6, stuck 0
```

`hoops` flies well and saves nobody.
