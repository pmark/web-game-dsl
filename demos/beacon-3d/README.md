# Beacon Defense 3D

[Beacon Defense](../beacon-campaign/README.md) seen from behind the beacon, in 3D. It
is here to show that the rules don't care how a game is drawn: the rules, the four
places, the sounds, the bots and the controls are imported from the flat game, and
nothing in them changed.

- Slide your thumb up to sail up the screen. The camera turns with the canyon, and the
  stick turns with the camera.
- The barge stays in the picture while you are near it. A pink arrow points at drifters
  that you can't see yet, and the small map shows the rest.

| File | What it holds |
| --- | --- |
| [`game.ts`](game.ts) | The land, the water, the trees and the camera, and the flat game's definition with `scene3d` added |
| [`models.ts`](models.ts) | Each kind as a list of plain shapes |
| [`beacon-3d.test.ts`](beacon-3d.test.ts) | That the rules are the same ones, that rock stands where the rules have it, and that it never hides the beacon while the bot plays |

```sh
npm run scaffold:stage -- /tmp/beacon-3d demos/beacon-3d/game.ts
```

Open `/tmp/beacon-3d/index.html`. Add `?autoplay` to watch the bot, `?flat` for the flat
pictures, or `?3d` to force 3D on a computer without a graphics processor, where it is slow.

The shared pieces are [`scene3d.ts`](../../src/gamespec/scene3d.ts),
[`models.ts`](../../src/gamespec/models.ts) and [`chase.ts`](../../src/gamespec/chase.ts).
The guide's [A whole game in 3D](../../docs/gamespec-authoring.md#a-whole-game-in-3d) says how to use them.
