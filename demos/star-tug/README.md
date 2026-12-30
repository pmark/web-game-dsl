# Star Tug

**[Build it step by step](https://pmark.github.io/web-game-dsl/learn/star-tug/)**, with every step to play. The same as [text for agents](https://pmark.github.io/web-game-dsl/learn/star-tug.md).

**A case study in one gesture.** Pull back, let go and watch: a game can need no more controls
than that. The scaffold draws the aim, and one command in the rules answers it.

A small slingshot game. Pull back anywhere, let go, and the tug flies the other
way. Crates it touches line up behind it, and each one in a line is worth 10
more than the one before it at the dock. A saw knocks crates out of the
line, and they drift free again. Picking up a crate starts the count over. Get 150 points with nine flicks, which takes five
crates in one line, or more in shorter ones.

[`game.ts`](game.ts) holds the rules, title and pictures, and the scaffold draws
it. Stage it into a new directory with

```sh
npm run scaffold:stage -- /tmp/star-tug demos/star-tug/game.ts
```

Open `/tmp/star-tug/index.html` and press Start.

## What comes from what

| In the game | The rule |
| --- | --- |
| Pull back and let go | `flick` in the definition gives a command that has a `launch` |
| The next flick waits until the tug rests | The command needs the state `aim`, which comes back when nothing is `launched` |
| The glass tube drains, and the next flick's part of it blinks | `gauge` in the definition shows `fuel`, which the command's `cost` takes from |
| Crates line up behind the tug | `join`, then `become` a kind with a `follow` that has `trail` |
| A long line is worth much more | The dock adds 1 to `tow`, then 10 `times` it |
| After the last flick, a line still docks | A timer in the state `dry` waits a moment before it takes the tug away, which loses |
| A saw sets a crate free | `remove` it and `spawn` a loose one there |

No rule weighs greed against safety. A longer line pays more, takes longer to
cross the saws' paths, and swings wider when the tug turns.
