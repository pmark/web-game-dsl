# Headless GameSpec v1

This page explains how the engine behaves: the order things happen in, and worked
examples with their traces. The [reference](../../docs/gamespec-reference.md) lists
every option and function, with an index of game ideas. To build a game, start with
the [authoring guide](../../docs/gamespec-authoring.md).

Define a plain object using `satisfies GameSpec` from `spec.ts`, or supply decoded JSON directly to `createSimulation` from `simulation.ts`. The factory validates and copies the spec. It returns `step(pointer?)`, `snapshot()`, `reset()`, and `order()` and `can()` for commands (family 13). The [fixtures](../__tests__/gamespec.test.ts) show complete collection and relay specs. The [family tests](../__tests__/gamespec-families.test.ts) and [examples](./examples.ts) cover the first seven behavior families below.

The caller owns the clock. Each call to `step()` advances one logical tick, using arena units per tick for speeds and ticks for cooldowns and schedules. A point sets a pointer destination, an omitted argument keeps it, and `null` clears it. Snapshots are detached copies with stable entity IDs within each run.

- Tick zero places initial entities in declaration order. Reset returns to tick zero with fresh IDs, scheduled spawns, cooldowns, counters, health, state, proximity pairs, movement state, and pointer state.
- Each step places scheduled entities, then chooses each entity's first applicable movement rule from the same set of pre-move positions. Pointer movement uses the destination clamped to the arena. Flee and seek choose a matching entity within range (see target selection). Coincident flee moves along positive x. Patrol reflects along one axis and always applies when reached.
- Emitters first fire one cooldown after birth and repeat at that interval, spawning after movement. An emitter with an optional `aim` stays ready until a matching target is in range, and one with `near` does too, without aiming at it. A fired entity, or a scheduled spawn with a `velocity`, follows that velocity whenever no movement rule applies. Emitted entities can overlap on their birth tick and first move on the next tick. A kind's optional `lifetime` expires the entity before emission and contact processing on its deadline tick.
- Circle contact includes tangency. A pair that moves farther in one tick than its combined radii also touches if it crossed on the way, so fast shots don't skip small targets. Whatever that removes, bounces or pushes out stays where the two met. Rules still run in spec order, so list the rule for walls before the one for what stands behind them. Orbiting entities only touch where they end the tick. Rules run in spec order and visit pairs in spawn order. Same-kind pairs appear once. All effects for a contact apply in order. A removed entity is immediately ineligible for subsequent contacts. Continuing overlaps can apply again on later ticks if both entities remain.
- The first matching outcome ends the run. Calls to `step()` then return the final state until reset.

All new fields are optional. A spec without them behaves as in v1, except that fast things now touch what they pass over, and its snapshots keep the same shape: snapshots only gain `state` when the spec declares `states`, an entity only gains `health` when its kind declares `health`, and it only has `statuses` while a status is active.

## Tick order and same-tick priority

Each `step()` runs these phases in order. A later phase sees every change made by an earlier one.

1. Advance `tick`, then place the spawns scheduled for it. A spawn with a `state` counts its tick from when that state began. Scheduled births move on their birth tick.
2. Movement: every entity picks its first applicable rule from pre-move positions. Steering results stay inside the arena. Flight (launch or spawn velocity) is unbounded, as in v1, so use `lifetime` to retire shots, or `edge` to keep something in (family 15). `friction` then slows what was launched, and `gravity` pulls whatever no rule steered, or along the axis that a rule left alone (family 18).
3. Expiry: entities whose `lifetime` ends this tick are removed. They do not emit, touch, or enter range. A shot without a `lifetime` also expires, once it is a whole arena away and still leaving. That covers anything with a `velocity` that has no emitter, status or carried entity, and no movement rules besides `seek` and `flee` with nothing in range.
4. Emitters fire in spawn order. One with a `chance` rolls when it is ready (family 14). Emitted entities don't move until the next tick.
5. Effects run in five groups. Orders come first, in the order they were given. Contacts then run in spec order, skipping rules whose `state` isn't the state at the start of the tick. Proximity enter and leave come next, in spec order. Statuses then deal their damage, in spawn order. Timers fire last, in spec order.
6. `push` effects move things, in the order they happened (family 11). `swap` effects then trade places. Nothing in phase 5 sees the new places. `become` effects then change kinds, and `join` effects give things an owner. `spawn` effects place their entities in the order they happened. Whatever a removed entity carries is removed too. Removed entities then place their `drops`, in spawn order and then listed order. New entities first move, touch and enter proximity ranges on the next tick. Removed entities leave the world, and their proximity pairs are dropped without a leave. Statuses applied this tick begin or renew, and cleared ones end, in the order of their effects. New statuses first count on the next tick. Then those that ran out end, and whatever an ended status let an entity carry leaves in the same tick. Last, carried entities whose `return` is over are placed.
7. Transitions: the first rule in spec order that applies fires, so at most one fires per tick. A rule applies when its `from` matches the current state or is omitted, its `to` differs from the current state, and its condition holds. Spawns at tick 0 of the new state are placed at once.
8. Outcomes: the first matching outcome in spec order ends the run. Outcomes see the counters and state left by phases 5–7.

A terminal run ignores further steps. No movement, effects, timers or transitions run until `reset()`.

## Behavior families

Each family below gives a data-only fragment and the trace it produces. Trace lines come from `traceTicks` in [`trace.ts`](./trace.ts) and read `tick: changes`. Changes are births (`+kind#id`), removals (`-kind#id`), health, statuses (`+burning`, `-burning`), counters, state and the run's status. An entity born and removed within one tick never appears in a snapshot, so it never appears in a trace. Every trace here, without the parenthetical notes, is asserted verbatim in [`gamespec-families.test.ts`](../__tests__/gamespec-families.test.ts), or for families 8 to 10 in [`gamespec-combine.test.ts`](../__tests__/gamespec-combine.test.ts). Families 11 and 14 to 16 are about places and luck, which a trace doesn't show well, so their tests check snapshots. The sections for families 12 and 13 link their own tests.

### 1. Movement and steering

`movement` is an ordered list in which the first applicable rule wins. `flee` and `seek` take an optional `select`:

- `nearest` is the default. It picks the closest target in range and breaks distance ties by spawn order. Something that joins an owner goes to the end of spawn order, with all it carries (family 9).
- `first` picks the earliest-spawned target in range, regardless of distance.
- `furthest-along` picks the one with the least of its path left to walk (family 16). Anything that isn't on a path comes last.
- `strongest` and `weakest` pick the one with the most or the least health. Anything without health comes last.

Nearest, and then spawn order, settle ties in the last three.

`emitter.aim` accepts the same `select`. With `within`, it only shoots at what is ahead: so many degrees to either side of the way the shooter last moved. `near` takes `within` too. A spawn may carry an initial `velocity`.

```json
{ "id": "finch", "radius": 1, "movement": [
  { "type": "flee", "target": "hawk", "range": 3, "speed": 2 },
  { "type": "patrol", "axis": "x", "speed": 1 }
] }
```

With a static hawk at (9, 9) and the finch at (7, 12), the finch patrols to (8, 12) and then (9, 12). On tick 3 it is exactly 3 away (inclusive), so it flees to (9, 14). On tick 4 it resumes patrol at (10, 14). Tests also cover the arena bounds for pointer, flee, seek and patrol, unclamped v1 aimed flight at the arena edge, along with tie-breaking, `first` versus `nearest` for steering and aiming, and replay after reset.

### 2. Contact and proximity

`contacts` fire on every tick that two circles overlap. Opt-in `proximity` rules fire `enter` once when a pair's center distance becomes at most `range`. They fire `leave` once when the distance exceeds it again. Pairs are tracked per rule by entity IDs in spawn order. Same-kind pairs appear once. Removal drops a pair without a leave, and reset clears all pairs.

```json
{ "first": "walker", "second": "lamp", "range": 3,
  "enter": [{ "type": "add", "counter": "enters", "amount": 1 }],
  "leave": [{ "type": "add", "counter": "leaves", "amount": 1 }] }
```

A walker moves one unit per tick past a lamp 6 units away, with a contact rule counting `touches`:

```text
3: enters 0→1     (distance 3: inclusive boundary)
5: touches 0→1    (overlap; contacts still repeat)
6: touches 1→2
7: touches 2→3
10: leaves 0→1    (distance 4: outside)
```

### 3. Effects

A kind may declare `health`, which is its maximum and, unless a spawn says otherwise, its starting value. Effects apply in listed order:

- `add` changes a counter. With `times`, it adds `amount` multiplied by another counter, as that one stands at that moment.
- `set` puts a counter at a value, such as a combo back at 0. A counter stays within the safe integer range.
- `remove` removes one side.
- `damage` subtracts health and removes the entity at 0 or below.
- `heal` adds health, clamped to the maximum.
- `apply` gives one side a status, and `clear` ends one (family 8).
- `spawn` places a kind where that side is, at the end of the tick.
- `become` turns that side into another kind, at the end of the tick (family 13).
- `join` makes the other side its owner, at the end of the tick (family 9).
- `push` moves that side away from the other, at the end of the tick (family 11).
- `bounce` turns a launch velocity around. With an `axis` it negates the velocity on that axis, only while it points toward the other entity. Without one it bounces off the round shape (family 15).
- `launch` sends that side off with a velocity of its own (family 15).

Effects on a side that is already removed do nothing. Because of that, a lethal contact removes its target once, and a persistent overlap cannot toggle a bounce back. The exception is `spawn`, which still places its kind there, so a spark on every hit also shows on the killing blow.

```json
{ "first": "dart", "second": "imp", "effects": [
  { "type": "remove", "side": "first" },
  { "type": "damage", "side": "second", "amount": 1 },
  { "type": "add", "counter": "hits", "amount": 1 }
] }
```

```text
1: hero#1 hp 5→3            (thorn: damage 2)
2: hero#1 hp 3→5            (salve: heal 3 clamps to 5)
3: +dart#6, hits 0→1        (two darts born on a 1-hp imp; only one hits)
```

A ball born overlapping a wall with velocity (1, 0.5) moves to (9, 10.5) and reflects. It then moves away through (8, 11) and (7, 11.5) while still overlapping, without toggling back.

### 4. Timers and cooldowns

A `timer` fires its effects at tick `at`. With `every`, it repeats on that interval. With a `state`, it only runs in that state, and `at` counts from when the state began. Without a `target`, it can only `add` and `set`. With a `target` kind or tag, the effects run once for each matching entity, in spawn order, with that entity as side `first`. A targeted `add` therefore counts once per entity. Emitter `cooldown` and `aim` are per-entity repeating timers.

```json
"timers": [
  { "at": 3, "effects": [{ "type": "add", "counter": "once", "amount": 1 }] },
  { "at": 2, "every": 3, "effects": [{ "type": "add", "counter": "pulse", "amount": 1 }] }
]
```

```text
2: pulse 0→1
3: once 0→1
5: pulse 1→2
8: pulse 2→3
```

An aimed turret with cooldown 2 is ready on tick 2. It holds until its patrolling mark is in range on tick 4, then fires on ticks 4, 6 and 8.

### 5. Spawning and expiry

Spawns are scheduled by tick. `lifetime` expires an entity on its deadline tick, before it can emit or touch anything (tick order step 3). One test shows a drone that expires on the tick its emitter is due and the tick it reaches a pad: it neither emits nor scores.

A kind's optional `drops` leave new entities behind when it is removed. `on` names the cause, and the first cause in a tick wins:

- `defeat`: `damage` took its last health. The kind must declare `health`.
- `expire`: its `lifetime` ran out. The kind must declare `lifetime`.
- `remove`: a `remove` effect took it.

A drop appears where its parent was. Optional `offset` moves it, kept inside the arena, and optional `velocity` launches it like a spawn. A drop can have drops of its own. Each generation takes one tick, so chains and cycles cannot run away inside a single `step()`. A cycle that drops more than one entity each time still grows every tick, so end those with a kind that drops nothing, or set `limits` (family 8).

```json
{ "id": "keg", "radius": 0.8, "health": 1, "drops": [{ "on": "defeat", "kind": "blast" }] },
{ "id": "blast", "radius": 2.4, "lifetime": 2 }
```

Expiry runs before contacts, so a dropped blast needs `lifetime` 2 to touch things on exactly one tick. In [`chainReactionExample`](./examples.ts), a blast damages kegs and slimes, and a slime drops two slimelets:

```text
31: +bolt#7
34: +blast#8, -keg#2, -bolt#7
35: +blast#9, -keg#3                                  (the first blast sets off the next keg)
36: +slimelet#10, +slimelet#11, -slime#6, -blast#8    (the second blast splits the slime)
37: -blast#9
```

### 6. Counters, state and transitions

Optional `states` names the run's states; the first is initial. Each `transitions` entry is `{ from?, to, when }`, where `when` is a `tick`, `counter` or `count` condition (family 12). A contact can be gated with `state`. An outcome can test `{ "type": "state", "state": "…" }`. See tick-order steps 5–8 for priority.

```json
"states": ["pickup", "deliver", "done"],
"transitions": [
  { "from": "pickup", "to": "deliver", "when": { "type": "counter", "counter": "carried", "comparison": "at-least", "value": 1 } },
  { "from": "deliver", "to": "done", "when": { "type": "counter", "counter": "delivered", "comparison": "at-least", "value": 1 } }
]
```

### 7. Target selection

This family uses the `select` policy from family 1. In [`defenseExample`](./examples.ts), the tower aims at the `first` raider in range. Each raider has health 2, and a repeating timer counts waves:

```text
1: +raider#3, +raider#4, wave 0→1
2: +bolt#5
3: raider#3 hp 2→1, -bolt#5, hits 0→1
4: +bolt#6
5: -raider#3, -bolt#6, hits 1→2, wave 1→2
6: +bolt#7
8: raider#4 hp 2→1, +bolt#8, -bolt#7, hits 2→3
9: wave 2→3
10: +bolt#9, -raider#4, -bolt#8, hits 3→4, won
```

### 8. Tags, statuses and limits

These make rules combine. A tag is a trait, and a rule can name a tag anywhere it can name a kind: `first`, `second`, and the `target` of `seek`, `flee`, `aim` and a timer. When a rule names two different tags and both entities have both, it runs once each way. It covers every kind that lists the tag, and every entity with a status that grants it. A tag can't share a kind's name. `damage` and `heal` pass over matching entities without health.

A status is a condition on one entity, given by an `apply` effect:

- `duration` is how many ticks it lasts. Applying it again restarts the duration but keeps its damage on beat. Omit it to last until cleared.
- `tags` are held while it lasts.
- `speed`, from 0 to 10, multiplies movement rules, not launch velocity. Several statuses multiply together.
- `friction`, from 0.01 to 100, multiplies the friction of a launched one (family 15).
- `size`, from 0.1 to 10, multiplies the radius, so contacts and pushes reach farther or less far. Proximity ranges, orbits and carried things keep their size. Something that grows at the arena's edge moves inside with whatever circles it, unless it is carried itself, and a wall pushes out whatever grows into it.
- `damage` takes `amount` health every `every` ticks. Running out of health is a `defeat`.
- `reverses` turns something that prowls back once, when the status begins (family 22).
- `clears` ends other statuses when this one is applied. A `clear` effect ends a status by itself. Within one tick, the later effect wins. A status that is cleared and applied again starts afresh, damage beat included.
- `drops` add to the kind's own drops when an entity leaves with the status.

A status changes nothing until the tick after it is applied, so fire spreads one touch per tick whatever the spawn order. Losing a tag ends a proximity pair without a leave.

```json
"statuses": [{ "id": "burning", "duration": 5, "tags": ["hot"], "damage": { "amount": 1, "every": 2 } }],
"kinds": [
  { "id": "torch", "radius": 1, "tags": ["hot"] },
  { "id": "log", "radius": 1, "health": 3, "tags": ["flammable"] }
],
"contacts": [{ "first": "hot", "second": "flammable",
  "effects": [{ "type": "apply", "side": "second", "status": "burning" }] }]
```

With a torch and three logs in a row, each touching the next, fire passes along the line:

```text
1: log#2 +burning
2: log#3 +burning
3: log#2 hp 3→2, log#4 +burning
4: log#3 hp 3→2
5: log#2 hp 2→1, log#4 hp 3→2
6: log#3 hp 2→1
7: log#4 hp 2→1, -log#2
8: -log#3
9: -log#4
```

Optional `limits` stop combinations from growing without end. Births past a limit are skipped, except that an emitter stays ready until there is room. Scheduled spawns are always placed.

- `entities` is the most that can be alive at once. It defaults to 1000, a backstop that keeps a runaway rule from freezing the page.
- `chain` is the most births in a row that each came from the one before, through `drops` or `spawn`. A shot counts as the same generation as whatever fired it, so a kind that emits its own kind needs `entities` to stop it.

[`gamespec-combine.test.ts`](../__tests__/gamespec-combine.test.ts) covers this family. [Tinderbox](../../demos/tinderbox/README.md) is a room built around it.

### 9. Links: companions and equipment

A kind's `carries` lists entities that are born with it and linked to it as their owner. A pet, a circling fireball and a boss's shield are all the same thing: ordinary entities with tags, health and rules of their own.

- `kind` is what it carries, and `count` is how many (1 if omitted, at most 100).
- `return` is how many ticks until a lost one is replaced. Without it, a lost one stays lost. One that a limit kept out appears once there is room, after `return` if there is one.

Three movement options use the link. They need a kind that something carries or that can `join`.

- `orbit` circles the owner at `distance`, one turn per `period` ticks (at least 1). A negative period turns the other way. Orbiters start evenly spaced and move with the owner in the same tick. A replacement takes the empty place among those still circling. An orbit may pass outside the arena.
- `follow` applies only while the owner is farther away than `distance`. With `"trail": true`, each follows the one ahead of it in place of the owner, in spawn order, so they walk in a line that closes up when one leaves. One that is busy with an earlier rule, such as a `seek`, is out of the line until it follows again.
- `"around": "owner"` on `seek` or `flee` measures `range` from the owner.

The first applicable rule still wins, so this fox runs back if it strays, then goes for enemies near the hero, then heels:

```json
{ "id": "hero", "radius": 0.8, "carries": [{ "kind": "fox", "return": 96 }] },
{ "id": "fox", "radius": 0.7, "health": 5, "movement": [
  { "type": "follow", "distance": 5, "speed": 0.6 },
  { "type": "seek", "target": "enemy", "range": 5, "speed": 0.4, "around": "owner" },
  { "type": "follow", "distance": 1.7, "speed": 0.5 }
] }
```

When an owner leaves, everything it carries leaves in the same tick with the cause `remove`. Carried entities count toward `limits.entities`, even when their owner was a scheduled spawn, and share their owner's place in a `chain`. A kind can't carry itself, directly or through others.

A `join` effect gives a loose thing an owner during play. From then on the owner carries it, so it can follow or orbit and it leaves with the owner. If what it joins has an owner itself, it joins the one at the top. Something that already has an owner stays with it. Joining ends a launch and moves the thing to the end of spawn order.

This hero gathers a growing line. To tell loose ones from the line, turn them into another kind as they join:

```json
"kinds": [
  { "id": "hero", "radius": 0.8, "movement": [{ "type": "pointer", "speed": 0.5 }] },
  { "id": "stray", "radius": 0.5 },
  { "id": "friend", "radius": 0.5, "movement": [
    { "type": "follow", "distance": 1.2, "speed": 0.8, "trail": true }
  ] }
],
"contacts": [{ "first": "hero", "second": "stray", "effects": [
  { "type": "join", "side": "second" },
  { "type": "become", "side": "second", "kind": "friend" }
] }]
```

Let followers go faster than their leader, or the line falls behind. A thing that joins brings all it carries, and those keep following it. So when one with a line of its own joins, its line branches off instead of merging into the longer one. [`gamespec-join.test.ts`](../__tests__/gamespec-join.test.ts) covers joining, and [Ducks in a Row](https://github.com/pmark/web-game-dsl/blob/819baaf/demos/ducks-in-a-row/README.md) is a game about it.

### 10. Abilities from a status: power-ups

A status can grant what a kind can do, to any entity and for as long as it lasts. All three fields have the same shape as on a kind, and add to the kind's own.

- `movement` rules are tried before the kind's own, newest status first. Applying a status again doesn't make it newer. If none applies, the kind's rules do. `follow`, `orbit` and `around` rules are skipped on an entity that nothing carries.
- `emitter` fires as well as the kind's own. Its cooldown starts with the status, and applying the status again doesn't restart it. A status can't switch off the kind's own emitter.
- `carries` entities arrive with the status, and are removed when it ends or is cleared, with their `remove` drops. Applying the status again keeps the same ones. If they can catch the same status, set `limits.entities`, because they share their owner's place in a `chain`.

This star gives whoever touches it a second shooter and two circling shields for ten seconds, at 12 ticks per second:

```json
"statuses": [{
  "id": "starry", "duration": 120,
  "emitter": { "kind": "bolt", "cooldown": 5, "aim": { "target": "enemy", "range": 8, "speed": 0.9 } },
  "carries": [{ "kind": "shield", "count": 2 }]
}],
"contacts": [{ "first": "star", "second": "creature", "effects": [
  { "type": "remove", "side": "first" },
  { "type": "apply", "side": "second", "status": "starry" }
] }]
```

Effects run in order and skip a side that is already removed, except `spawn`, which still runs.

### 11. Push: walls, crowds, knockback and pulling

`push` moves one side straight away from the other. Without it, circles overlap freely. Which side gives way decides what a thing is:

| To get this | Effects on the contact |
| --- | --- |
| A wall or a heavy thing | `{ "type": "push", "side": "first" }`, so only the first side moves |
| A wind or current that carries whoever is steered | `{ "type": "push", "side": "second", "share": 0, "distance": 0.1, "way": { "x": 1, "y": 0 } }` on a wide unseen circle |
| A crowd that doesn't pile up | Both sides, each with `"share": 0.5` |
| Knockback from a shot, even one removed by the same hit | `{ "type": "push", "side": "second", "share": 0, "distance": 1.5 }` |
| A magnet or a whirlpool | A wide circle, with `"share": 0` and a negative `distance` |
| A blast wave that hits once | The knockback effect, in a `proximity` rule's `enter` |

`share` is how much of the overlap that side gives way by in a tick, and defaults to 1. Less than 1 between both sides is softer, so they sink into each other. More than 1 is scaled down, so they only part. `distance` is added to it once. Shares add up within one rule, not between rules.

- Pushes wait until the end of the tick, so a wall can also hurt: every other rule still sees the touch.
- The engine goes over the tick's touching pairs four times, because parting one pair can press another together. Overlaps can remain in a tight crowd and settle over the next ticks. A crowd that presses in faster than about a third of its members' radius each tick still jostles.
- Knockback goes in a straight line and stops at the first solid thing in its way, however far it was thrown. The arena's edge turns it along the edge, and its own orbiting shields don't stop it. Something that can give way lets it sink in a little and is shoved along from the next tick. Several in one tick add up. A contact whose shares total less than 1, or whose `push` has a `chance`, doesn't stop knockback.
- A crowd leaning on somebody by a wall that stands still slides them along it. Only a wall much thinner than they are, or a heavy thing walking into them, can still squeeze them through. Make walls about as big as what they hold in. A wall made of circles is bumpy, so something resting in a dip can't be knocked along it.
- A push never takes anything out of the arena. Something that already flew out isn't brought back, or pushed farther out.
- Something moved by `orbit` can push but isn't pushed. It moves along when its owner is pushed.
- A push doesn't change a launch velocity. Add `bounce` to turn something around, or `launch` to send it off.
- A wall holds at any speed. Whatever moves into something that stands still stops where they meet and slides along it for the rest of its move. This happens at the wall's own rule, so list that rule before the ones for what stands behind the wall.
- Two things in exactly the same place part sideways. The rule's first side goes left.

[`gamespec-push.test.ts`](../__tests__/gamespec-push.test.ts) covers this family. [Ring Out](https://github.com/pmark/web-game-dsl/blob/819baaf/demos/ring-out/README.md) is a game with no health or damage, only shoves: it adds `bounce` and `friction`, so that they travel through a cluster.

### 12. Rewards and waves

A drop with a `counter` in place of a `kind` changes a counter by `amount` when the entity leaves. It is how a defeat pays gold or scores, whatever caused it. It can have `times` too, and drops run in order, so one drop can raise a combo and the next can score by it.

A spawn with a `state` appears only in that state. Its `tick` counts from the start of the state, and tick 0 appears at once. If the state ends first, the spawn is called off. If the state begins again, so does the spawn.

A `count` condition compares how many living entities match a kind or tag, plus the spawns still to come: those of this state, and any without a state. So `at-most` 0 means a wave is cleared, not that it hasn't begun, and one rule starts the next wave:

```json
"states": ["wave1", "wave2", "cleared"],
"kinds": [{ "id": "moth", "radius": 0.7, "health": 2, "tags": ["enemy"],
  "drops": [{ "on": "defeat", "counter": "gold", "amount": 1 }] }],
"spawns": [
  { "kind": "moth", "state": "wave1", "tick": 12, "at": { "x": 1, "y": 1 } },
  { "kind": "moth", "state": "wave2", "tick": 12, "at": { "x": 9, "y": 1 } }
],
"transitions": [
  { "from": "wave1", "to": "wave2", "when": { "type": "count", "of": "enemy", "comparison": "at-most", "value": 0 } },
  { "from": "wave2", "to": "cleared", "when": { "type": "count", "of": "enemy", "comparison": "at-most", "value": 0 } }
]
```

A spawn can also set `health`, up to its kind's own. Use it to bring a wounded player into the next room.

[`gamespec-waves.test.ts`](../__tests__/gamespec-waves.test.ts) covers this family.

### 13. Commands: build, upgrade, sell and swap

A command is something the player can order an entity to do. It has a `target` kind or tag, an optional `state` it works in, an optional `cost` taken from a counter, and `effects`. The target is side `first`. There is no other side, unless the command has a `with`.

`become` turns an entity into another kind. It keeps its ID, place, statuses, owner and the damage it has taken, down to 1 health at the least. A launch velocity stays too. Its emitter and lifetime start again. If several rules turn one entity in the same tick, the last wins. Turning into the kind it already is does nothing. A kind without health has no damage to remember, so a tower that is sold and built again is whole.

Turning into a kind that carries something fills those places again. If what it carries can turn into a carrier too, set `limits.entities`, because a `chain` doesn't count it.

```json
"commands": [
  { "id": "build", "target": "pad", "cost": { "counter": "gold", "amount": 8 },
    "effects": [{ "type": "become", "side": "first", "kind": "totem" }] },
  { "id": "sell", "target": "totem", "effects": [
    { "type": "become", "side": "first", "kind": "pad" },
    { "type": "add", "counter": "gold", "amount": 4 }
  ] }
]
```

Call `order({ command: 'build', target: 7 })` with an entity's ID from a snapshot. It runs in the next `step`. `can` takes the same order and says whether it would work now, which tells a page when to enable a button. An order that can't be paid for, or whose target or state is wrong by then, does nothing and costs nothing. Each entity takes one order per tick. Orders are part of the input, so a replay must give them on the same ticks.

A command `with` a second kind or tag takes two things. The order names the second one by its ID, as its own `with`, and that is side `second`. The two must differ, and both have then had their order for the tick. `swap` makes them trade places:

```json
{ "id": "swap", "target": "tower", "with": "tower", "effects": [{ "type": "swap" }] }
```

Give `order({ command: 'swap', target: 7, with: 9 })`. Everything but the place stays, such as the wait for the next shot, and orbits go along. One in an orbit itself can't swap. Contacts and proximity rules can use `swap` too, but a contact trades the two again on every tick it lasts.

[`gamespec-commands.test.ts`](../__tests__/gamespec-commands.test.ts) covers this family. [Ember Road](https://github.com/pmark/web-game-dsl/blob/819baaf/demos/ember-road/README.md) swaps its towers. [Cinder Keep](https://github.com/pmark/web-game-dsl/blob/819baaf/demos/cinder-keep/README.md) uses families 12 and 13 for its waves, gold and totems.

### 14. Chance: repeatable luck

`chance` is a number from 0 to 1. Put it on a drop, an emitter, or any effect of a contact, proximity rule, timer or command. Leave it out and the thing always happens.

```json
"seed": 7,
"kinds": [{ "id": "imp", "radius": 1, "health": 2,
  "drops": [{ "on": "defeat", "kind": "gem", "chance": 0.25 }] }],
"contacts": [{ "first": "shot", "second": "imp", "effects": [
  { "type": "damage", "side": "second", "amount": 1 },
  { "type": "damage", "side": "second", "amount": 3, "chance": 0.1 }
] }]
```

- The spec's `seed` decides all of it, and defaults to 0. The same seed, spec and input always give the same run. For a new run, give the same spec another `seed`.
- Each effect and drop rolls by itself, so two chances on one defeat are independent.
- A contact rolls on every tick it lasts, 12 times a second in most games. For one roll per touch, use a `proximity` rule's `enter`, or remove the shot.
- An emitter rolls each time it is ready. A miss waits for another `cooldown`.
- An emitter's `place` puts what it makes at a random spot along the arena's `edge` or `anywhere` in it. An `aim` still measures its range from the emitter, but launches from the new place.
- Adding or removing something with a `chance` or `place` can change what a seed gives. So can a rule that makes more things, because each thing's luck comes from its ID. Other rules don't reshuffle it.

For luck outside the rules, such as choosing rooms or upgrades, use [`randomFrom`](./random.ts) with the same seed and names of your own.

[`gamespec-chance.test.ts`](../__tests__/gamespec-chance.test.ts) covers this family. [Huddle](https://github.com/pmark/web-game-dsl/blob/819baaf/demos/huddle/README.md) is a merging game that uses it.

### 15. Flicks: launch, bounce, friction and edge

These make slingshots, golf, pool, pinball and brick breakers. Each works alone.

- `launch` gives a side a velocity of `speed`, in place of any it had. In a command it goes where the order aims. In a contact or proximity rule it goes straight away from the other side, so a contact with it is a pinball bumper.
- `bounce` without an `axis` reflects off the round shape, at the angle where the two first touched. `keep`, from 0 to 1, is how much of the speed they met at is left.
- `share`, from 0 to 1, is how much of the bounce a side takes. It defaults to 1, which makes the other side a wall. With 0.5 on both, two launched things trade speed as equal pool balls do. More than 1 between them is scaled down.
- A kind's `edge: "bounce"` turns a launched one back at the arena's edge.
- A kind's `friction` is the speed a launched one loses each tick until it lies still. It needs an `edge`, so that nothing comes to rest out of reach.
- A status's `friction` multiplies the kind's. For sand or ice, let a wide circle `apply` a status with a `duration` of 1 to what rolls over it. Above 1 is sand, and below 1 is ice.
- `launched` is a tag the engine gives to anything with a launch velocity. Use it in rules, or count it to wait until everything lies still. A spec can't use the name for a kind or a tag of its own.

```json
"states": ["aim", "roll"],
"kinds": [{ "id": "ball", "radius": 0.8, "edge": "bounce", "friction": 0.04 }],
"commands": [{ "id": "flick", "target": "ball", "state": "aim",
  "effects": [{ "type": "launch", "side": "first", "speed": 1.7 }] }],
"contacts": [{ "first": "ball", "second": "ball", "effects": [
  { "type": "bounce", "side": "first", "share": 0.5 },
  { "type": "bounce", "side": "second", "share": 0.5 }
] }],
"transitions": [
  { "from": "aim", "to": "roll", "when": { "type": "count", "of": "launched", "comparison": "at-least", "value": 1 } },
  { "from": "roll", "to": "aim", "when": { "type": "count", "of": "launched", "comparison": "at-most", "value": 0 } }
]
```

Give the order an `aim`: `order({ command: 'flick', target: 1, aim: { x: 0, y: -0.5 } })` launches it up at half of `speed`. An aim longer than 1 counts as 1. Without an aim, or with one of no length, or on something in an orbit, the order does nothing and costs nothing.

On a page, [`play`](./play.ts) does the whole gesture. `flick: { command: 'flick', reach: 7 }` turns a press, a pull back and a release into that order, at full strength once the pull is 7 arena units long. While the player pulls, each frame has a `flick` with the `target` and `aim`, and `drawAim` from [`sprites.ts`](./sprites.ts) draws them as a line of dots. A game that the scaffold draws only needs that same `flick` in its definition, as [Star Tug](../../demos/star-tug/README.md) has.

- Launching lasts only while nothing steers the thing. A movement rule that applies takes over, and friction still wears the launch down meanwhile. Something with movement rules hits others as hard as it moves, like a bat, but takes no bounce itself. Something in an orbit can't be launched, nor can a timer launch anything, and others bounce off it as if it stood still.
- Only things that come closer bounce, so a touch that lasts for several ticks counts once. A `launch` in a contact has no such check, and repeats while they touch.
- Balls that settle against each other can overlap a little. Add a `push` with a `share` of 0.5 to both sides, as [Pocket Comet](https://github.com/pmark/web-game-dsl/blob/819baaf/demos/pocket-comet/README.md) does.
- A bounce in a tight crowd is worked out pair by pair, so a rack of balls breaks a little differently than on a real table.
- `share` also sets how heavy a side seems. With 0.2 and 0.8, the second side leaves faster than the first one came. Between equal balls, no bounce adds speed.

[`gamespec-flick.test.ts`](../__tests__/gamespec-flick.test.ts) covers this family.

### 16. Paths

`paths` names routes through the arena, each a list of corners. A `path` movement rule walks one at a steady speed, from wherever the entity is to the first corner and on to the last. Corners may lie outside the arena.

```json
"paths": [{ "id": "road", "points": [{ "x": 2, "y": 2 }, { "x": 8, "y": 2 }, { "x": 8, "y": 6 }] }],
"kinds": [{ "id": "ant", "radius": 1, "movement": [
  { "type": "seek", "target": "sugar", "range": 3, "speed": 1 },
  { "type": "path", "path": "road", "speed": 1 }
] }]
```

- Whatever takes an entity off its path only delays it. This ant leaves the road for sugar nearby, then heads for the corner it was walking to.
- At the end of the path the rule stops applying, and the next one does.
- What comes from an entity on a path goes on from the same corner: its drops, its `spawn` effects, its shots and what it carries. So do its own other forms after a `become`.
- An entity remembers its corner on each path, so a status can send it along another one for a while.

Aim with `"select": "furthest-along"` to hit whoever is closest to the end.

[`gamespec-paths.test.ts`](../__tests__/gamespec-paths.test.ts) covers this family. [Ember Road](https://github.com/pmark/web-game-dsl/blob/819baaf/demos/ember-road/README.md) is a tower defense built on it.

### 17. Ways around walls: route

`seek` and `pointer` go straight for their goal and lean on whatever is in the way. With `route: true` they find a way around it:

```json
{ "type": "seek", "target": "sheep", "range": 40, "speed": 0.19, "route": true }
```

- It goes around what stands still, has no movement rules and stops it with a `push`, the same things that count as a wall in family 11. Give a pond or a tower such a `push` and it is walked around too. Crowds and moving things are not.
- While nothing is in the way, it moves exactly as it would without `route`.
- When there is no way through, it goes straight and leans on the wall.
- `range` and `select` still measure straight lines, so the nearest target can be the longest walk.
- It plans on a grid of at most 5000 points. In an arena up to about 34 by 34 they are half a unit apart, and up to about 70 by 70 one unit, so it finds gaps that are one cell wide on a drawn map. In bigger arenas, make gaps wider.
- Ways are shared by everything of one size that heads for the same place and kept until a wall moves, changes size, appears or goes.
- `flee` can't have it. Running away has no goal to find a way to.

[`gamespec-route.test.ts`](../__tests__/gamespec-route.test.ts) covers this family. [Sheepdog](../../demos/sheepdog/README.md) and [Paint Tag](https://github.com/pmark/web-game-dsl/blob/819baaf/demos/paint-tag/README.md) are built on it.

### 18. Gravity, thrust and speed

These make landers, jetpacks, thrown things, wells and wind. Each works alone, and with family 15.

- A kind's `gravity` is the speed it gains on every tick, along each axis. It only pulls while no movement rule applies. A `pointer`, `patrol`, `seek` or `flee` with an `axis` is the exception: it steers along that axis, and gravity still pulls along the other, so something can walk or drive over hills. Its walking speed becomes its launch velocity, so it keeps going after the rule stops, until `friction` or a bounce slows it. Gravity moves first and gains speed after, so with `{ "x": 0, "y": 0.1 }` something dropped at y 5 stays there on tick 1, and is at 5.1 on tick 2 and 5.3 on tick 3.
- `launch` with `adds: true` changes the speed something has, in place of setting it. An order that does so on every tick is an engine. A `cost` on the command is its fuel.
- In a contact, `adds` pushes away from the other side on every tick they touch, and a negative `speed` pulls. A wide circle that nobody draws is then a gravity well. A thin stream of small ones is the wind under a rotor. With a `way`, everything in the circle goes that way, wherever it is, which is a steady wind or a river's current. With `around` it goes clockwise around the other side in place of away from it, so a pull and an `around` in one contact make a whirlpool.
- A contact's `speed` limits it to hard or gentle touches: `atMost` for one and `above` for the other, with the same number, so that exactly one of them runs. It compares how far the two moved in this tick, so an earlier rule that bounces them doesn't change the answer.

```json
"kinds": [
  { "id": "ship", "radius": 0.8, "gravity": { "x": 0, "y": 0.002 } },
  { "id": "well", "radius": 8 },
  { "id": "ground", "radius": 0.6 }
],
"commands": [{ "id": "thrust", "target": "ship", "cost": { "counter": "fuel", "amount": 1 },
  "effects": [{ "type": "launch", "side": "first", "speed": 0.005, "adds": true }] }],
"contacts": [
  { "first": "well", "second": "ship", "effects": [{ "type": "launch", "side": "second", "speed": -0.001, "adds": true }] },
  { "first": "ground", "second": "ship", "speed": { "above": 0.08 }, "effects": [{ "type": "remove", "side": "second" }] },
  { "first": "ground", "second": "ship", "effects": [
    { "type": "push", "side": "second" }, { "type": "bounce", "side": "second", "keep": 0 }] }
]
```

- Whatever has gravity counts as `launched` nearly all the time, also at rest on the ground, so don't wait for it to lie still.
- To rest on something, it needs both a `push`, which holds it up, and a `bounce` with a low `keep`, which stops its speed from growing. On a slope it slides down.
- Something that falls out of the arena is removed like any other shot. What gravity will bring back is not.
- A contact with a `speed` isn't a wall for `route` or for knockback, even if it has a `push`, because it only stops some things. Use a second rule without one, as above.
- An orbit counts as standing still, and so does something that a `push` with a `distance` knocks into a wall. To smash things into walls, `launch` them.
- A movement rule that takes over only covers the fall. The speed it had comes back when the rule stops applying.
- A kind with gravity also bounces while its movement rules don't apply or keep to one `axis`, unlike others with movement rules.
- With `edge: "bounce"`, gravity never makes it bounce higher than before, but nothing stops the bouncing either. To come to rest, land on solid things whose `bounce` has a low `keep`.

[`gamespec-gravity.test.ts`](../__tests__/gamespec-gravity.test.ts) covers this family. [Featherdown](https://github.com/pmark/web-game-dsl/blob/819baaf/demos/featherdown/README.md) is a game built on it.

### 19. Worlds that go round

- `arena.loops` names the player's kind or tag. After every move, each thing is put where it is nearest the first one that matches, so the seam is always half a world away. Contacts, `seek`, `proximity` and aim need no special case.
- Places run on past 0 and the arena's width. After three laps, the player's `x` is three widths larger. Use `x` modulo the width to compare places between runs.
- With nobody left to match, the world stays laid out around the last place.
- There is no left or right edge: nothing is kept in or turned back there, and `patrol` along `x` goes round and round. Shots never leave, so give them a `lifetime`. A `route` or a `path` is refused.
- `arena.loopsY` joins the top and bottom too, with the same rules for `y` and the height.
- Keep every `range` and radius well below half the width.

[`gamespec-loops.test.ts`](../__tests__/gamespec-loops.test.ts) covers this family, and [Lambs Away](https://github.com/pmark/web-game-dsl/blob/819baaf/demos/lambs-away/README.md) is a game built on it.

### 20. Boxes: bricks, paddles, walls and platforms

`box: { width, height }` on a kind makes it a box in place of a circle. The `radius` then rounds its corners, and both sides are at least twice that. Every rule works on it as before.

```json
{ "id": "brick", "radius": 0.1, "box": { "width": 2.2, "height": 1 } }
```

- What meets a flat side bounces, launches and is pushed straight away from that side. At a corner it goes off at an angle, as it does from a small circle.
- Contacts, `near` and a tap measure from its side. Proximity ranges, orbits and paths measure from its center.
- A box never turns. For a slope, use a row of circles, or [`terrain`](./terrain.ts).
- A status's `size` makes the whole box larger or smaller, corners and all. To make only one side longer, let it `become` another kind.
- A ball always leaves a flat paddle at the angle it came, mirrored. To let a player aim, make what the ball meets round and give it a `launch`, as [Rose Window](https://github.com/pmark/web-game-dsl/blob/819baaf/demos/rose-window/README.md) does.

[`gamespec-box.test.ts`](../__tests__/gamespec-box.test.ts) covers this family.

### 21. Marching: ranks and winding lines

A `march` walks along a row. At its end it goes `drops` down to the next row and walks back. With no row left below, it goes up again.

```json
{ "type": "march", "speed": 0.05, "drops": 1, "together": "invader", "hurry": 4 }
```

- With `together`, all that match keep their places and turn when the first one meets the edge. Give each of their kinds the same rule. They share one speed, the middle of what their statuses make of it, so slowing a few slows all a little.
- `hurry` makes them faster the fewer are left. The last one goes `hurry` times as fast.
- Without `together`, each one turns by itself. Put them in a row and they wind down as one line, with the same gaps round every corner. Something that they turn at, named in `turns`, splits the line when it appears in the middle, as in [Freight Line](https://github.com/pmark/web-game-dsl/blob/819baaf/demos/freight-line/README.md).
- A `march` always applies. Rules before it, or a status with its own `movement`, take something out of line for a while.
- An entity keeps its direction when it becomes another kind. An arena that `loops` refuses a march.

[`gamespec-march.test.ts`](../__tests__/gamespec-march.test.ts) covers this family, and [Brass Parade](https://github.com/pmark/web-game-dsl/blob/819baaf/demos/brass-parade/README.md) is a game built on it.

### 22. Prowling: hunters in a maze

A `prowl` keeps to the middle of the lanes between `walls`, one `cell` wide, and never turns back by itself. One cell early, it picks the open way that ends nearest to its goal as the crow flies. When two are as good, up wins before left, down and right.

```json
{ "type": "prowl", "speed": 0.15, "cell": 2, "walls": "hedge", "target": "moth", "ahead": 1, "mirror": "hunter" }
```

- With a `target` it hunts the nearest that matches. `ahead` heads for that many cells in front of it, `mirror` for the far side of that spot as seen from another hunter, and `beyond` leaves a target that is closer to the next rule.
- With `corners` it heads for one of those places, drawn anew at each cell. With neither it takes random turns.
- A few hunters that differ only in these close in from all sides, though none knows of another's plan. They can also be fooled, which is the fun. For one that always finds the way, use `seek` with `route`.
- A status with a `prowl` of its own sends hunters home or scares them. With `reverses`, it also turns them back in the middle of their next cell, so a player sees the change.
- `apart` names others that it never overlaps, usually by the tag they share. Each fills the cell it is in, and on its way between two it fills both. One that wants a full cell waits while the other is leaving. It waits for as long as it takes to walk two cells, and then goes elsewhere. When two meet head-on, both turn back. One that can't takes another way, and one with nowhere to go sends back whoever is behind it. Let them be born in the middle of cells, and not two in one, because nothing moves them apart afterwards. Leave plenty of free cells too: a maze that is nearly full, such as six in a ring of ten cells, can still jam.
- An arena that `loops` refuses a prowl. Nothing has to push it off the walls.

[`gamespec-prowl.test.ts`](../__tests__/gamespec-prowl.test.ts) covers this family, and [Moth Hour](https://github.com/pmark/web-game-dsl/blob/819baaf/demos/moth-hour/README.md) is a game built on it.

### 23. Mounts and turning: shovels, plows and bats

A `mount` movement rule fixes a carried thing to its owner, `ahead` of its middle and `aside` to its right, and it turns with the owner. Several small circles in a row make a flat side, and a bent row makes a cup, so something that is steered can push things along without them slipping off.

```json
"kinds": [
  { "id": "shovel", "radius": 1, "movement": [{ "type": "pointer", "speed": 0.4 }],
    "turns": { "most": 26, "backs": { "within": 45, "ticks": 12 } },
    "carries": [{ "kind": "left" }, { "kind": "right" }] },
  { "id": "left", "radius": 0.5, "tags": ["blade"], "movement": [{ "type": "mount", "ahead": 1, "aside": -0.5 }] },
  { "id": "right", "radius": 0.5, "tags": ["blade"], "movement": [{ "type": "mount", "ahead": 1, "aside": 0.5 }] },
  { "id": "ball", "radius": 0.8, "edge": "bounce", "friction": 0.03 }
],
"contacts": [{ "first": "blade", "second": "ball", "effects": [
  { "type": "push", "side": "second" },
  { "type": "bounce", "side": "second", "keep": 0.1 }
] }]
```

- The `push` keeps the ball out of the blade, and the `bounce` gives it the blade's speed, so it glides on when the blade stops. With a `push` and a `bounce` of 0.5 on both sides between balls, a shove goes through a whole cluster.
- A kind's `turns` limits how fast it turns to face the way it goes. Without it, a thing faces the way it last moved at once, and what is mounted on it jumps around with it.
- `backs` lets it back away for some ticks before it turns round. So it doesn't sweep away what it has just brought.
- What is mounted has the speed it swings at, so a turn hits like a bat. Nothing can push or launch it, as with an orbit, and it may stick out of the arena.
- Something that circles in an `orbit` doesn't turn, so a mount on it keeps to the same side.
- A snapshot has the `heading` of a kind with `turns`. A picture that `heads` turns to it.

[`gamespec-mount.test.ts`](../__tests__/gamespec-mount.test.ts) covers this family. [Huddle](https://github.com/pmark/web-game-dsl/blob/819baaf/demos/huddle/README.md) is built on it.

## What left the world

A snapshot lists in `left` everything that left in its tick, as it was then, with a `cause` of `defeat`, `expire` or `remove`. The field is absent when nothing left. It includes entities that were born and removed in the same tick, which `entities` never shows. Rules don't use it. Pages do, for sounds and effects.

## Pictures and sound

[`sprites.ts`](./sprites.ts) and [`sound.ts`](./sound.ts) turn two tables of data into drawing and sound for a page. They read snapshots and never change the simulation. See [Pictures and sound](../../docs/gamespec-authoring.md#pictures-and-sound). [`sparks.ts`](./sparks.ts) flies [exhaust, explosions and dust](../../docs/gamespec-authoring.md#exhaust-explosions-and-dust), which feel the gravity, wells and winds in the rules.

## Examples

[`examples.ts`](./examples.ts) holds original, data-only specs that the tests replay.

- `collectionExample`: steering to (14, 10) and then (6, 16) gives
  `1: -coin#2, coins 0→1` · `4: near 0→1` (inclusive range 4) · `5: near 1→0` (the sprite fled instead of patrolling) · `9: -coin#3, coins 1→2, won`.
- `defenseExample`: the trace above.
- `courierExample`: a tiny courier. Steering to the parcel, then the dropoff, gives
  `2: -parcel#2, carried 0→1, state pickup→deliver` · `4: delivered 0→1, state deliver→done, won`.
  Visiting the dropoff first scores nothing (the contact is gated to `deliver`). The one-shot deadline then gives `6: late 0→1, lost`.
- `chainReactionExample`: drops combined with health, contact, steering, aiming and expiry. [`demos/chain-reaction/`](https://github.com/pmark/web-game-dsl/blob/819baaf/demos/chain-reaction/) is a newer one-tap game built on the same idea.

## Kitchen Sink

[`demos/kitchen-sink/`](../../demos/kitchen-sink/README.md) is a complete small game that uses every GameSpec option. Run it with `npm run demo:kitchen-sink`. When you add an option to `spec.ts`, its coverage test fails until the game uses the option too.

## Reference ECS sources

These pinned public sources from bitECS v0.3.40, the version this repository depends on, show the system shapes GameSpec mirrors as data:

- [Movement system over position and velocity](https://github.com/NateTheGreatt/bitECS/blob/57ab9b424ecd18aa2f3b01b415045706d0f702cb/README.md#L71-L97) and its `pipe` of fixed systems. GameSpec runs the same idea as a fixed per-tick phase order, with a caller-owned tick instead of wall-clock delta.
- [`enterQuery` and `exitQuery`](https://github.com/NateTheGreatt/bitECS/blob/57ab9b424ecd18aa2f3b01b415045706d0f702cb/docs/INTRO.md#L190-L198), the model for proximity `enter` and `leave`.
- [System with enter, update and exit phases](https://github.com/NateTheGreatt/bitECS/blob/57ab9b424ecd18aa2f3b01b415045706d0f702cb/docs/INTRO.md#L211-L249) and the [time system](https://github.com/NateTheGreatt/bitECS/blob/57ab9b424ecd18aa2f3b01b415045706d0f702cb/docs/INTRO.md#L251-L269), which correspond to movement plus timers and cooldowns.
- [`addEntity` and `removeEntity`](https://github.com/NateTheGreatt/bitECS/blob/57ab9b424ecd18aa2f3b01b415045706d0f702cb/docs/INTRO.md#L54-L62), which correspond to scheduled spawns, emission and expiry.

## Checks

Run these after a change:

- `npm test -- --runInBand src/__tests__/gamespec` runs the GameSpec fixtures and family tests.
- `npm run docs:reference` rewrites the [reference](../../docs/gamespec-reference.md) from the comments in this directory. The tests fail if it is out of date.
- `npm test -- --runInBand` runs the full configured suite.
- `npx tsc --noEmit --strict --skipLibCheck --esModuleInterop --target es2022 --lib es2023,dom,dom.iterable --module esnext --moduleResolution node --types jest,node src/gamespec/*.ts src/__tests__/gamespec*.ts demos/kitchen-sink/*.ts demos/tinderbox/*.ts` is the focused strict check.
- `npx biome check src/gamespec src/__tests__/gamespec.test.ts src/__tests__/gamespec-families.test.ts demos` is lint.
- `npm run build:npm -- --outDir node_modules/.cache/gamespec-build` type-checks and builds `src/` with scratch output. It must exit 0. Tests and demos are outside this build.

## On a page

[`play.ts`](./play.ts) runs a simulation in a browser: ticks, drawing, steering and pausing. After each tick and each change of phase it calls the page's `ticked` or `changed`, then every `subscribe` listener.

[`overlay.ts`](./overlay.ts) is an optional React layer over the canvas. It reads through `subscribe` and never changes the simulation. [Add a HUD or menus](../../docs/gamespec-authoring.md#add-a-hud-or-menus-with-react) shows how to use it, and [`gamespec-overlay.test.ts`](../__tests__/gamespec-overlay.test.ts) covers it.
