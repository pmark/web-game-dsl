# Trigger recipes

A trigger is a rule that says "when this happens, do that". Find the "when" in
the first table, then copy the nearest recipe. Each option is described in the
[reference](gamespec-reference.md).

| When | Use | The effects go in |
| --- | --- | --- |
| Two things touch, on every tick they touch | `contacts` | `effects` |
| Two things touch hard, or gently | `contacts` with a `speed` | `effects` |
| Two things come near or first touch, once per approach | `proximity` | `enter` |
| Two things part | `proximity` | `leave` |
| A set time, or a steady beat | `timers` | `effects` |
| Something is defeated, runs out of time or is removed | `drops` on its kind | A kind that appears there, or a counter |
| A counter reaches a value, or a wave is cleared | `transitions` | A new state, which contacts, spawns and timers can require |
| The player presses a button on the page | `commands` | `effects` on the entity it was given to |
| The player picks one thing and then another | `commands` with a `with` | `effects` on both, such as `swap` |
| Something should last a while | `statuses` | Given by `apply`, ended by `clear` |
| The run is won or lost | `outcomes` | Nothing, because the run ends |

## Rules that catch people out

- Two circles touch when their centers are no farther apart than both radii
  together. A proximity `range` ignores the radii, so to mean "touch", set
  `range` to their sum.
- A contact also catches a fast pair that crosses during a tick. Proximity looks
  only at where the two end up, so a dash or a fast shot can pass through a small
  `range` unseen. Use a contact for those, or a wider `range`.
- A contact repeats on every tick. Damage in a contact usually needs a `remove`
  in the same list, or a proximity rule instead.
- `leave` doesn't run when one of the two is removed. If `enter` gave a status
  that only `leave` clears, the status then stays. Use a short status that a
  contact renews when either side can disappear.
- A status applied on tick 60 shows in that tick's snapshot and works on the ticks
  after it. With `duration` 30, that is ticks 61 to 90.
- Anything a `spawn` or a drop places first moves and touches on the next tick.
  Scheduled `spawns` do both on the tick they appear, except at `tick` 0 of a
  `state`, which places them at the end of the tick. A shot can touch on the
  tick it is fired, and moves on the next.
- One tick moves the run through at most one transition.

## Recipes

Each recipe is the part to add to this game. The [tests](../src/__tests__/gamespec-triggers.test.ts)
run every one of them exactly as written.

```json
{
    "version": 1,
    "arena": { "width": 40, "height": 40 },
    "counters": {},
    "kinds": [
        { "id": "hero", "radius": 1, "health": 10, "movement": [{ "type": "pointer", "speed": 1 }] }
    ],
    "spawns": [{ "tick": 0, "kind": "hero", "at": { "x": 5, "y": 20 } }],
    "contacts": [],
    "outcomes": []
}
```

### Find an ability, or a key

A contact with a `when` acts only while that holds. The gate stays shut until the hero has the
key. For an ability that stays with the player from game to game, name its counter in `keeps`, as
[Stunt Jet Rescue](../demos/stunt-jet-rescue/README.md) does with a leap.

```json
{
    "counters": { "keys": 0 },
    "kinds": [{ "id": "key", "radius": 1 }, { "id": "gate", "radius": 2 }],
    "spawns": [
        { "tick": 0, "kind": "key", "at": { "x": 5, "y": 30 } },
        { "tick": 0, "kind": "gate", "at": { "x": 20, "y": 20 } }
    ],
    "contacts": [
        {
            "first": "hero",
            "second": "key",
            "effects": [
                { "type": "add", "counter": "keys", "amount": 1 },
                { "type": "remove", "side": "second" }
            ]
        },
        {
            "first": "hero",
            "second": "gate",
            "when": { "type": "counter", "counter": "keys", "comparison": "at-least", "value": 1 },
            "effects": [{ "type": "remove", "side": "second" }]
        },
        { "first": "gate", "second": "hero", "effects": [{ "type": "push", "side": "second" }] }
    ]
}
```

### Say when there is enough to finish

Berries only count at the nest, and a storm takes what is carried. `total` holds what is
home and carried together, so bringing it home leaves it as it is. The state `enough`
lasts as long as the load would finish the job. Give it a sound with
`{ on: 'state', state: 'enough', sound: 'bell' }`, as
[Honey Hurry](../demos/honey-hurry/game.ts) does.

```json
{
    "states": ["gather", "enough"],
    "counters": { "home": 0, "carried": 0, "total": 0 },
    "kinds": [{ "id": "berry", "radius": 1 }, { "id": "nest", "radius": 1 }],
    "spawns": [
        { "tick": 0, "kind": "berry", "at": { "x": 12, "y": 20 } },
        { "tick": 0, "kind": "berry", "at": { "x": 16, "y": 20 } },
        { "tick": 0, "kind": "nest", "at": { "x": 5, "y": 30 } }
    ],
    "contacts": [
        {
            "first": "hero",
            "second": "berry",
            "effects": [
                { "type": "remove", "side": "second" },
                { "type": "add", "counter": "carried", "amount": 1 },
                { "type": "add", "counter": "total", "amount": 1 }
            ]
        },
        {
            "first": "hero",
            "second": "nest",
            "effects": [
                { "type": "add", "counter": "home", "amount": 1, "times": "carried" },
                { "type": "set", "counter": "carried", "to": 0 }
            ]
        }
    ],
    "timers": [
        {
            "at": 60,
            "every": 60,
            "effects": [
                { "type": "add", "counter": "total", "amount": -1, "times": "carried" },
                { "type": "set", "counter": "carried", "to": 0 }
            ]
        }
    ],
    "transitions": [
        { "from": "gather", "to": "enough", "when": { "type": "counter", "counter": "total", "comparison": "at-least", "value": 2 } },
        { "from": "enough", "to": "gather", "when": { "type": "counter", "counter": "total", "comparison": "at-most", "value": 1 } }
    ]
}
```

### Hurt once per touch

The range is both radii together. Staying doesn't hurt again, and coming back does.

```json
{
    "kinds": [{ "id": "spikes", "radius": 1 }],
    "spawns": [{ "tick": 0, "kind": "spikes", "at": { "x": 20, "y": 20 } }],
    "proximity": [
        { "first": "spikes", "second": "hero", "range": 2, "enter": [{ "type": "damage", "side": "second", "amount": 2 }] }
    ]
}
```

### Have a status only while touching

The contact renews a status that lasts 2 ticks, so it ends just after they part.
This also works when the plate disappears.

```json
{
    "statuses": [{ "id": "shielded", "duration": 2 }],
    "kinds": [{ "id": "plate", "radius": 2 }],
    "spawns": [{ "tick": 0, "kind": "plate", "at": { "x": 20, "y": 20 } }],
    "contacts": [
        { "first": "plate", "second": "hero", "effects": [{ "type": "apply", "side": "second", "status": "shielded" }] }
    ]
}
```

To cover a wider area, give the kind a wide `radius`, or `carries` an unseen
kind that has one.

### Land softly or break

`speed` tells a soft touch from a hard one. Use the same number for `atMost` and
`above`, and exactly one of the two rules runs. `gravity` makes the egg fall, and
the egg on the left starts higher up.

```json
{
    "counters": { "landed": 0, "broken": 0 },
    "kinds": [
        { "id": "egg", "radius": 0.5, "gravity": { "x": 0, "y": 0.02 } },
        { "id": "nest", "radius": 1 }
    ],
    "spawns": [
        { "tick": 0, "kind": "egg", "at": { "x": 10, "y": 5 } },
        { "tick": 0, "kind": "egg", "at": { "x": 30, "y": 26 } },
        { "tick": 0, "kind": "nest", "at": { "x": 10, "y": 30 } },
        { "tick": 0, "kind": "nest", "at": { "x": 30, "y": 30 } }
    ],
    "contacts": [
        { "first": "egg", "second": "nest", "speed": { "atMost": 0.5 }, "effects": [{ "type": "remove", "side": "first" }, { "type": "add", "counter": "landed", "amount": 1 }] },
        { "first": "egg", "second": "nest", "speed": { "above": 0.5 }, "effects": [{ "type": "remove", "side": "first" }, { "type": "add", "counter": "broken", "amount": 1 }] }
    ]
}
```

### Heal every few ticks while touching

A status can only take health. This one grants a tag instead, and a timer heals
whatever has the tag. The beat belongs to the timer, not to the moment of touching.

```json
{
    "statuses": [{ "id": "resting", "duration": 1, "tags": ["healing"] }],
    "kinds": [
        { "id": "shrine", "radius": 1 },
        { "id": "thorns", "radius": 1 }
    ],
    "spawns": [
        { "tick": 0, "kind": "shrine", "at": { "x": 20, "y": 20 } },
        { "tick": 0, "kind": "thorns", "at": { "x": 5, "y": 10 } }
    ],
    "contacts": [
        { "first": "shrine", "second": "hero", "effects": [{ "type": "apply", "side": "second", "status": "resting" }] }
    ],
    "proximity": [
        { "first": "thorns", "second": "hero", "range": 2, "enter": [{ "type": "damage", "side": "second", "amount": 6 }] }
    ],
    "timers": [{ "at": 10, "every": 10, "target": "healing", "effects": [{ "type": "heal", "side": "first", "amount": 1 }] }]
}
```

### Set on fire, spread it and put it out

Anything `hot` lights anything `flammable`. The `clear` effect ends the fire early.

```json
{
    "statuses": [{ "id": "burning", "duration": 40, "tags": ["hot"], "damage": { "amount": 1, "every": 10 } }],
    "kinds": [
        { "id": "torch", "radius": 1, "tags": ["hot"] },
        { "id": "log", "radius": 1, "health": 5, "tags": ["flammable"] },
        { "id": "pond", "radius": 2 }
    ],
    "spawns": [
        { "tick": 0, "kind": "torch", "at": { "x": 20, "y": 20 } },
        { "tick": 0, "kind": "log", "at": { "x": 28, "y": 20 } },
        { "tick": 0, "kind": "log", "at": { "x": 29.5, "y": 20 } },
        { "tick": 0, "kind": "pond", "at": { "x": 20, "y": 30 } }
    ],
    "contacts": [
        { "first": "hot", "second": "flammable", "effects": [{ "type": "apply", "side": "second", "status": "burning" }] },
        { "first": "hot", "second": "hero", "effects": [{ "type": "apply", "side": "second", "status": "burning" }] },
        { "first": "pond", "second": "hero", "effects": [{ "type": "clear", "side": "second", "status": "burning" }] }
    ]
}
```

Burning things that keep touching keep each other burning.

### Spring a trap once

The trap releases two bats and is gone. Two spawns land on the same point.

```json
{
    "kinds": [
        { "id": "trap", "radius": 1 },
        { "id": "bat", "radius": 0.5, "movement": [{ "type": "seek", "target": "hero", "range": 60, "speed": 0.3 }] }
    ],
    "spawns": [{ "tick": 0, "kind": "trap", "at": { "x": 20, "y": 20 } }],
    "contacts": [
        {
            "first": "trap",
            "second": "hero",
            "effects": [
                { "type": "spawn", "side": "first", "kind": "bat" },
                { "type": "spawn", "side": "first", "kind": "bat" },
                { "type": "remove", "side": "first" }
            ]
        }
    ]
}
```

To set them apart, drop the bats from the trap on `remove`, each with an `offset`.

### Hurt everything near a hit, once

The rocket leaves a blast that lives for 2 ticks. It needs the second one, because it
acts on the tick after it appears.

```json
{
    "kinds": [
        { "id": "rocket", "radius": 0.5 },
        { "id": "orc", "radius": 1, "health": 5 },
        { "id": "blast", "radius": 1, "lifetime": 2 }
    ],
    "spawns": [
        { "tick": 0, "kind": "rocket", "at": { "x": 2, "y": 10 }, "velocity": { "x": 1, "y": 0 } },
        { "tick": 0, "kind": "orc", "at": { "x": 20, "y": 10 } },
        { "tick": 0, "kind": "orc", "at": { "x": 20, "y": 12.5 } },
        { "tick": 0, "kind": "orc", "at": { "x": 20, "y": 30 } }
    ],
    "contacts": [
        {
            "first": "rocket",
            "second": "orc",
            "effects": [
                { "type": "spawn", "side": "first", "kind": "blast" },
                { "type": "remove", "side": "first" }
            ]
        }
    ],
    "proximity": [
        { "first": "blast", "second": "orc", "range": 4, "enter": [{ "type": "damage", "side": "second", "amount": 3 }] }
    ]
}
```

### Change every enemy at a set time

A timer with a `target` acts on everything that matches when it fires. The target
is side `first`. Wolves that appear later aren't changed, unless you add `every`.

```json
{
    "statuses": [{ "id": "enraged", "speed": 2 }],
    "kinds": [
        { "id": "wolf", "radius": 1, "movement": [{ "type": "seek", "target": "hero", "range": 60, "speed": 0.1 }] }
    ],
    "spawns": [
        { "tick": 0, "kind": "wolf", "at": { "x": 35, "y": 5 } },
        { "tick": 0, "kind": "wolf", "at": { "x": 35, "y": 35 } }
    ],
    "timers": [{ "at": 50, "target": "wolf", "effects": [{ "type": "apply", "side": "first", "status": "enraged" }] }]
}
```

### Make one touch change things everywhere

An effect only reaches the pair that touched. To reach further, the bell leaves an
unseen `ring` for 2 ticks, and a proximity rule wide enough for the whole arena
does the rest. Here the bell can only be rung once.

```json
{
    "statuses": [{ "id": "alert" }],
    "kinds": [
        { "id": "bell", "radius": 1 },
        { "id": "ring", "radius": 0.1, "lifetime": 2 },
        { "id": "guard", "radius": 1 }
    ],
    "spawns": [
        { "tick": 0, "kind": "bell", "at": { "x": 20, "y": 20 } },
        { "tick": 0, "kind": "guard", "at": { "x": 35, "y": 5 } },
        { "tick": 0, "kind": "guard", "at": { "x": 35, "y": 35 } }
    ],
    "contacts": [
        {
            "first": "bell",
            "second": "hero",
            "effects": [
                { "type": "spawn", "side": "first", "kind": "ring" },
                { "type": "remove", "side": "first" }
            ]
        }
    ],
    "proximity": [
        { "first": "ring", "second": "guard", "range": 60, "enter": [{ "type": "apply", "side": "second", "status": "alert" }] }
    ]
}
```

### Count defeats

A drop can change a counter. It counts only the cause it names, so an imp that
leaves in another way isn't counted.

```json
{
    "counters": { "defeated": 0 },
    "kinds": [
        { "id": "imp", "radius": 1, "health": 2, "drops": [{ "on": "defeat", "counter": "defeated", "amount": 1 }] }
    ],
    "spawns": [
        { "tick": 0, "kind": "imp", "at": { "x": 12, "y": 20 } },
        { "tick": 0, "kind": "imp", "at": { "x": 20, "y": 20 } }
    ],
    "contacts": [
        { "first": "hero", "second": "imp", "effects": [{ "type": "damage", "side": "second", "amount": 1 }] }
    ]
}
```

### Score a combo, and lose it

Each coin raises the combo first, so the first is worth 10, the second 20 and
the third 30. A spike puts the combo back to 0 and leaves the score alone.

```json
{
    "counters": { "combo": 0, "score": 0 },
    "kinds": [
        { "id": "coin", "radius": 1 },
        { "id": "spike", "radius": 1 }
    ],
    "spawns": [
        { "tick": 0, "kind": "coin", "at": { "x": 10, "y": 20 } },
        { "tick": 0, "kind": "coin", "at": { "x": 20, "y": 20 } },
        { "tick": 0, "kind": "spike", "at": { "x": 30, "y": 20 } }
    ],
    "contacts": [
        { "first": "hero", "second": "coin", "effects": [
            { "type": "remove", "side": "second" },
            { "type": "add", "counter": "combo", "amount": 1 },
            { "type": "add", "counter": "score", "amount": 10, "times": "combo" }
        ] },
        { "first": "hero", "second": "spike", "effects": [{ "type": "set", "counter": "combo", "to": 0 }] }
    ]
}
```

### Gather followers in a line

A stray that touches the hero turns into a friend and lines up behind the others.

```json
{
    "kinds": [
        { "id": "stray", "radius": 0.5 },
        { "id": "friend", "radius": 0.5, "movement": [{ "type": "follow", "distance": 2, "speed": 1.5, "trail": true }] }
    ],
    "spawns": [
        { "tick": 0, "kind": "stray", "at": { "x": 10, "y": 20 } },
        { "tick": 0, "kind": "stray", "at": { "x": 20, "y": 20 } }
    ],
    "contacts": [
        { "first": "hero", "second": "stray", "effects": [
            { "type": "join", "side": "second" },
            { "type": "become", "side": "second", "kind": "friend" }
        ] }
    ]
}
```

### Do things in order

Each state allows one contact. Touching a switch too early does nothing.

```json
{
    "counters": { "pressed": 0 },
    "states": ["red", "blue", "done"],
    "kinds": [
        { "id": "red-switch", "radius": 1 },
        { "id": "blue-switch", "radius": 1 }
    ],
    "spawns": [
        { "tick": 0, "kind": "red-switch", "at": { "x": 10, "y": 10 } },
        { "tick": 0, "kind": "blue-switch", "at": { "x": 30, "y": 10 } }
    ],
    "contacts": [
        { "state": "red", "first": "hero", "second": "red-switch", "effects": [{ "type": "add", "counter": "pressed", "amount": 1 }] },
        { "state": "blue", "first": "hero", "second": "blue-switch", "effects": [{ "type": "add", "counter": "pressed", "amount": 1 }] }
    ],
    "transitions": [
        { "from": "red", "to": "blue", "when": { "type": "counter", "counter": "pressed", "comparison": "at-least", "value": 1 } },
        { "from": "blue", "to": "done", "when": { "type": "counter", "counter": "pressed", "comparison": "at-least", "value": 2 } }
    ],
    "outcomes": [{ "result": "won", "when": { "type": "state", "state": "done" } }]
}
```

### Send in a boss at a score

Reaching the score changes the state, and a spawn waits for that state. The timer
belongs to the fight too, so the boss gets angry 30 ticks after it appears.

```json
{
    "counters": { "score": 0 },
    "states": ["collect", "fight"],
    "statuses": [{ "id": "angry", "speed": 2 }],
    "kinds": [
        { "id": "coin", "radius": 0.5 },
        { "id": "boss", "radius": 2, "movement": [{ "type": "seek", "target": "hero", "range": 60, "speed": 0.1 }] }
    ],
    "spawns": [
        { "tick": 0, "kind": "coin", "at": { "x": 10, "y": 20 } },
        { "tick": 0, "kind": "coin", "at": { "x": 14, "y": 20 } },
        { "state": "fight", "tick": 0, "kind": "boss", "at": { "x": 35, "y": 35 } }
    ],
    "contacts": [
        {
            "first": "hero",
            "second": "coin",
            "effects": [
                { "type": "add", "counter": "score", "amount": 1 },
                { "type": "remove", "side": "second" }
            ]
        }
    ],
    "timers": [
        { "state": "fight", "at": 30, "target": "boss", "effects": [{ "type": "apply", "side": "first", "status": "angry" }] }
    ],
    "transitions": [
        { "from": "collect", "to": "fight", "when": { "type": "counter", "counter": "score", "comparison": "at-least", "value": 2 } }
    ]
}
```
