# Sheepdog 3D

**[Build it step by step](https://pmark.github.io/web-game-dsl/learn/sheepdog-3d/)**, with every step to play. The same as [text for agents](https://pmark.github.io/web-game-dsl/learn/sheepdog-3d.md).

**A case study in rules that don't care how a game is drawn.** The rules, the sounds, the bots,
the button and the levels are imported from [Sheepdog](../sheepdog/README.md), and nothing in them changed.

- Slide your thumb to run the dog. The camera follows it from behind and above.
- An orange arrow at the edge points at a wolf that you can't see yet.

| File | What it holds |
| --- | --- |
| [`game.ts`](game.ts) | The hills, the trees and the camera, and the flat game's definition with `scene3d` added |
| [`models.ts`](models.ts) | Each kind as a list of plain shapes. The dog and the wolf are one shape in two coats |
| [`sheepdog-3d.test.ts`](sheepdog-3d.test.ts) | That everything but the title and the picture is the flat game's |

```sh
npm run scaffold:stage -- /tmp/sheepdog-3d demos/sheepdog-3d/game.ts
```

Open `/tmp/sheepdog-3d/index.html`. Add `?autoplay` to watch the bot, `?flat` for the flat
pictures, or `?3d` to force 3D on a computer without a graphics processor, where it is slow.

The guide's [A whole game in 3D](../../docs/gamespec-authoring.md#a-whole-game-in-3d) says how to make one.
