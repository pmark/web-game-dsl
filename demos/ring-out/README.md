# Ring Out

A small game about shoving. Nothing has health and nothing deals damage. You win
by getting 35 foes into the whirlpools within 90 seconds, and you lose if the
crowd shoves you in.

It shows the `push` effect. [`game.ts`](game.ts) holds the rules, title and
colors, and the scaffold draws it. Stage it into a new directory with

```sh
npm run scaffold:stage -- /tmp/ring-out demos/ring-out/game.ts
```

Open `/tmp/ring-out/index.html` and press Start. Keep a whirlpool between you
and the crowd, and they walk into it.

## What comes from what

Every use of `push` is one contact rule:

| In the game | The rule |
| --- | --- |
| The crowd surrounds you and can carry you along | `body` things push each other, half each |
| Posts block everyone, and big foes block you | Only the other side moves |
| You bump small foes back | A push with a `distance` |
| Whirlpools draw everyone in | A negative `distance` |
| A blue horn blows foes away | It spawns a wide `wave` that pushes |
| A yellow star gives you bumpers | A status carries two circling `bumper`s, which push |

No rule says that a horn or a bumper can sink a foe, or that a crowd can sink
you. That follows from pushing things near a whirlpool.
