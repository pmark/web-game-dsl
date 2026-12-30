# Pond

**[Build it step by step](https://pmark.github.io/web-game-dsl/learn/pond/)**, with every step to play. The same as [text for agents](https://pmark.github.io/web-game-dsl/learn/pond.md).

**A case study in a world that runs itself.** No rule says how many fish there should be.
The booms and the famines come from who eats whom.

A fish tank that runs itself, and runs itself into the ground. Algae spread,
minnows eat algae, pike eat minnows. Keep all three alive for three minutes with
only a pinch of food and a net.

[`spec.ts`](spec.ts) holds the rules, [`game.ts`](game.ts) the pictures, sounds,
buttons and live count, and [`bot.ts`](bot.ts) the players that test it. The
scaffold draws it. Stage it into a new directory with

```sh
npm run scaffold:stage -- /tmp/pond demos/pond/game.ts
```

Open `/tmp/pond/index.html` and press Start, or add `?autoplay` to watch a bot.

## What comes from what

| In the game | The rule |
| --- | --- |
| Algae spread only where there is room | A `spore` lands `anywhere`, and one that lands on algae is removed |
| A fish that has eaten rests, then is hungry again | It `become`s a kind with a `lifetime`, which drops the hungry kind when it expires |
| Fish that eat well have young | Only the rested kind has an `emitter` |
| Fish starve | A `timer` damages every hungry fish. A meal is a new kind with full health |
| Food lands where you tap | An unseen `hand` has fast `pointer` movement, and the `feed` command drops food at it |

No rule mentions a number of fish. Plenty of algae means plenty of minnows about
half a minute later, then plenty of pike, then a famine. Taking out a pike too
early only makes the next crash of algae worse.

## Does looking after it matter?

`npm run trials -- pond 40` plays 40 ponds with each bot:

```text
idle         won 3, lost 37, stuck 0
feeder       won 2, lost 38, stuck 0
catcher      won 2, lost 38, stuck 0
busy         won 0, lost 40, stuck 0
keeper       won 32, lost 8, stuck 0
```

Only the keeper looks at the numbers. The others do nothing, only feed, or take
out any fish as soon as they can.
