# Lantern Dragon

Grow a paper dragon out of lanterns, and lead it through the moon gate. Inspired
by the 1976 arcade game Blockade, which began the snake games.

- Slide to turn. The dragon never stops, and the edges of the sky turn it back.
- Every lantern in the line does something:
  - **Fire** shoots sparks at ink that comes near.
  - **Wind** holds ink off, and fans sparks that fly through it, so that they hit
    twice as hard.
  - **Frost** freezes ink. Frozen ink is harmless, and good to eat.
- Ink puts out the first lantern that it touches. It hurts if you bite it, and so
  does biting yourself.
- With enough lanterns, the moon gate opens. Each lantern that goes through is worth
  more than the last, so you can stay and grow for longer if you dare.

[`spec.ts`](spec.ts) holds the rules, [`game.ts`](game.ts) the looks and sounds,
and [`bot.ts`](bot.ts) the players that test it. The scaffold draws it:

```sh
npm run scaffold:stage -- /tmp/lantern-dragon demos/lantern-dragon/game.ts
```

Open `/tmp/lantern-dragon/index.html` and press Start. Add `?autoplay` to watch the bot.

## What comes from what

| In the game | The rule |
| --- | --- |
| A dragon that never stops | `turns` in the `pilot`, and a command whose `launch` doesn't add |
| The line behind it | `follow` with `trail` |
| Growing | `join` and `become` when the head touches a lantern |
| Biting only what has settled in the line | `speed: { atMost }` on the contact, because a new lantern rushes to its place |
| One bite costs one heart | A status that brings one short-lived `knock`, and only renews while it lasts |
| Wind and cold around a lantern | An unseen circle that it `carries` |
| Frozen ink that thaws | `become` a kind whose `lifetime` ends in a `drop` of the old one |
| Later lanterns are worth more | `add` with `times` |
