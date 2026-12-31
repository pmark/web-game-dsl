/**
 * A place or a velocity. Distances are arena units and velocities are arena
 * units per tick. `x` runs from 0 to the arena's width and `y` from 0 to its
 * height. The demos draw `y` downward.
 *
 * @plain
 */
export type Point = Readonly<{ x: number; y: number }>;

/**
 * Which match to pick when several are in range. `nearest` is the default, and
 * also settles ties in the others, after which the earliest-spawned wins.
 *
 * - `first` takes the earliest-spawned, whatever its distance.
 * - `furthest-along` takes the one with the least of its path left.
 * - `strongest` and `weakest` take the one with the most or least health.
 *
 * @ideas tower that keeps firing at the leader; tower that stops leaks; sniper for the toughest enemy; finishing off the weak
 */
export type TargetPolicy =
    | 'nearest'
    | 'first'
    | 'furthest-along'
    | 'strongest'
    | 'weakest';
const POLICIES: readonly TargetPolicy[] = [
    'nearest',
    'first',
    'furthest-along',
    'strongest',
    'weakest',
];

/**
 * A route through the arena. A kind walks it with a `path` movement rule.
 *
 * @ideas road for tower defense enemies; patrol route with corners; race track; conveyor
 * @example { id: 'road', points: [{ x: 0, y: 3 }, { x: 12, y: 3 }, { x: 12, y: 18 }] }
 */
export type Path = Readonly<{
    /** The name that `path` movement rules use. */
    id: string;
    /** The corners to walk to, in order. They may lie outside the arena. */
    points: readonly Point[];
}>;

/**
 * One way a kind can move. A kind lists several in order, and each tick the
 * first one that applies wins. Speeds are arena units per tick. When none
 * applies, the entity keeps its launch velocity, or stands still.
 */
export type Movement =
    /**
     * Moves toward the player's pointer at `speed` (above 0) and stops on it.
     * Applies while there is a pointer, and stays inside the arena. A page can
     * steer it with a thumb stick instead, as the scaffold does, and then it
     * goes the way the stick points, at up to `speed`, without a `route`.
     *
     * @ideas player follows a finger or mouse; drag to steer; hero steered with a thumb stick or joystick; tap to walk there around walls; car that drives over hills; paddle or basket that only slides sideways
     * @example { type: 'pointer', speed: 0.5 }
     */
    | Readonly<{
          type: 'pointer';
          speed: number;
          /** Finds a way around whatever stands still and stops it, as in `seek`. */
          route?: true;
          /**
           * Only moves along `x` or `y`, and keeps its row or column wherever the pointer is.
           * A push can move it to another. It can't have a `route` too, which would lead it away.
           */
          axis?: 'x' | 'y';
      }>
    /**
     * Goes back and forth between the arena's edges along `axis`
     * (`x` or `y`). A negative `speed` starts toward 0, and 0 is refused. It always applies, so rules listed after it
     * never run.
     *
     * @ideas guard or platform that goes back and forth
     * @example { type: 'patrol', axis: 'x', speed: -0.2 }
     */
    | Readonly<{ type: 'patrol'; axis: 'x' | 'y'; speed: number }>
    /**
     * Walks along a row, and at its end goes down to the next one and walks
     * back. With no row left below, it goes up again. It always applies, so
     * rules listed after it never run. By itself, each one turns where it is, so
     * a line of them winds down like a snake, and one in the middle that has
     * gone leaves two lines. With `together`, all turn at once.
     *
     * @ideas ranks of invaders; marching army; centipede; train that winds down a slope; conveyor in rows; line that splits when it is hit
     * @example { type: 'march', speed: 0.05, drops: 1, together: 'invader', hurry: 4 }
     */
    | Readonly<{
          type: 'march';
          /** Arena units per tick. Negative starts to the left. 0 is refused. */
          speed: number;
          /** How far the next row is, above 0. */
          drops: number;
          /**
           * All that match keep their places, and turn when the first of them
           * meets the edge. Give each of their kinds the same rule. One that
           * another rule moves for a while still counts.
           */
          together?: Selector;
          /** Turns at these too, as at the arena's edge. */
          turns?: Selector;
          /**
           * How many times as fast the last one goes, at least 1. The fewer are
           * left, the faster they are. Needs `together`.
           */
          hurry?: number;
      }>
    /**
     * Keeps to the lanes of a maze, and never turns back by itself. One cell
     * early, it picks the way that ends nearest to where it wants to be, as the
     * crow flies. So it can be fooled, unlike a `seek` with `route`. With a
     * `target` it wants to be there, with `corners` at one of those, and with
     * neither it turns at random. Several with a different `ahead`, `mirror` or
     * `beyond` close in from all sides without knowing of each other. With
     * `apart` they also never overlap.
     *
     * @ideas maze ghosts; ghosts that never overlap; enemies that turn back when they meet; one that chases, one that cuts you off, one that flanks and one that is shy; guards in corridors; frightened enemies that run about; patrol that circles a corner
     * @example { type: 'prowl', speed: 0.15, cell: 2, walls: 'hedge', target: 'moth', ahead: 2 }
     */
    | Readonly<{
          type: 'prowl';
          /** Arena units per tick, above 0. */
          speed: number;
          /** Arena units from one lane to the next, as `cell` in a map. */
          cell: number;
          /** What fills a cell that it can't enter. */
          walls: Selector;
          /** Whom it is after, the nearest that matches. Without one that matches, the next rule applies. */
          target?: Selector;
          /** Heads for this many cells ahead of the target, a whole number from 0. When the target faces up, also as many to the left, as the arcade machine did. */
          ahead?: number;
          /** Heads for the other side of that place, as far from it as the nearest of these is. */
          mirror?: Selector;
          /** Only applies while the target is at least this many cells away, above 0. */
          beyond?: number;
          /** Places to head for in place of a target. It draws one of several at each cell. */
          corners?: readonly Point[];
          /** Others that it never overlaps, such as its own tag. It stays at least a cell from each: it waits a while for one that is leaving the next cell, and where two meet head-on, both turn back. Give all of them the same `cell` and `apart`. Let them be born in the middle of cells, and not two in one, because nothing moves them apart afterwards. */
          apart?: Selector;
      }>
    /**
     * Walks a path from wherever it is to the next corner and on to the last,
     * at `speed` (above 0), the way `path` names. At the end it stops applying, so the next rule
     * does. It remembers its corner if something takes it off the path.
     *
     * @ideas tower defense enemy on a road; delivery cart; guard on a route
     * @example { type: 'path', path: 'road', speed: 0.2 }
     */
    | Readonly<{ type: 'path'; path: string; speed: number }>
    /**
     * `seek` moves toward a match and `flee` moves away from it. Applies while
     * a match is in range, and stays inside the arena.
     *
     * @ideas enemy that chases; enemy that walks around walls; people who walk over hills; homing missile; prey that runs away; pickup magnet; bait and decoys
     * @example { type: 'seek', target: 'hero', range: 8, speed: 0.2 }
     */
    | Readonly<{
          type: 'flee' | 'seek';
          /** What to chase or run from. */
          target: Selector;
          /** How near a match must be, center to center. Above 0. Exactly `range` counts. */
          range: number;
          /** Arena units per tick, above 0. */
          speed: number;
          /** Which match to pick. Defaults to `nearest`. */
          select?: TargetPolicy;
          /** `owner` measures `range` from the owner, to guard it instead of itself. Needs a kind that something carries. */
          around?: 'owner';
          /**
           * Only moves along `x` or `y`. With `gravity` it still falls along the
           * other one, so it walks over hills. Not with a `route`.
           */
          axis?: 'x' | 'y';
          /**
           * Only for `seek`, with `axis: 'x'` and a kind that has `gravity`.
           * Hills change its speed: it gains this much on a slope of 1 down, as
           * a part of `speed`, and loses as much on the way up. It builds up as
           * it goes, stays in a jump, and ends between 0.5 and 2 times `speed`.
           * Above 0.
           */
          rolls?: number;
          /**
           * Only for `seek`. Finds a way around whatever stands still and stops
           * it with a `push`, such as walls, trees and ponds. Without it,
           * `seek` walks straight and gets stuck. With no way through, it
           * walks straight too. In an arena of up to about 34 by 34 it finds
           * gaps that are half a unit wider than itself.
           */
          route?: true;
      }>
    /**
     * Moves toward the owner at `speed`, only while the owner is farther away
     * than `distance`. Both are above 0. Needs a kind that something `carries`
     * or that can `join`.
     *
     * @ideas companion or pet that stays close; escort; trailing helper; snake or conga line; train of wagons
     * @example { type: 'follow', distance: 1.7, speed: 0.5 }
     */
    | Readonly<{
          type: 'follow';
          distance: number;
          speed: number;
          /**
           * Makes a line: each follows the one ahead of it in place of the
           * owner, in the order they were born or joined. When one leaves, the
           * line closes up.
           */
          trail?: true;
      }>
    /**
     * Circles the owner at `distance` (above 0, at most 1000000), one turn per `period`
     * ticks (at least 1). A negative period turns the other way. It may pass
     * outside the arena. Needs a kind that something `carries`.
     *
     * @ideas orbiting fireball; rotating shield; circling drones
     * @example { type: 'orbit', distance: 2.5, period: 24 }
     */
    | Readonly<{ type: 'orbit'; distance: number; period: number }>
    /**
     * Stays fixed to the owner, and turns with it: `ahead` of its middle, which is
     * behind it when negative, and `aside`, which is to its right when positive. Both
     * are at most 1000000 either way. It may pass outside the arena. It hits what it
     * meets as hard as it moves, also when it only swings around. Give the owner
     * [`turns`](#turns), or it faces wherever it last moved at once. Needs a kind that
     * something `carries`. Several in a row make a flat side, a cup or any other shape.
     *
     * @ideas flat side of a paddle; bat; plow; shovel; broom; sword or shield held in front; wings; shape made of several circles; tail that hurts
     * @example { type: 'mount', ahead: 1, aside: -0.8 }
     */
    | Readonly<{
          type: 'mount';
          /** Arena units ahead of the owner's middle. Defaults to 0. */
          ahead?: number;
          /** Arena units to the owner's right. Defaults to 0. */
          aside?: number;
      }>;

/**
 * How a kind turns to face the way it goes. Without it, a thing faces the way it last
 * moved at once. It starts out facing the way it is launched, or else right. Snapshots
 * give the `heading` of a kind that has this. What is a [`mount`](#movement-mount) on it
 * turns with it, and so does the cone of its `aim`.
 *
 * @ideas slow turn of a heavy thing; truck; boat; tank; shovel with a flat side; backing up without turning round
 * @example { most: 30, backs: { within: 45, ticks: 10 } }
 */
export type Turns = Readonly<{
    /** The most degrees it turns in a tick, above 0 and up to 180. */
    most: number;
    /** Goes backward for a while before it turns round, so it can back away from something. */
    backs?: Readonly<{
        /** How many degrees to either side of straight back count, above 0 and up to 90. */
        within: number;
        /** How many ticks of that it backs up for, at least 1. Then it turns. */
        ticks: number;
    }>;
}>;

/**
 * Entities linked to their owner: born with it, able to `follow` or `orbit`
 * it, and removed with it. They have tags, health and rules of their own. A
 * kind can't carry itself, even through others. To add one during play, use the
 * `join` effect.
 *
 * @ideas companion or pet; orbiting equipment; boss with a shield; second weapon on one character; aura around a character
 * @example { kind: 'fox', return: 96 }
 */
export type Carry = Readonly<{
    /** The kind it carries. */
    kind: string;
    /** How many, spaced evenly when they orbit. From 1 to 100, and 1 by default. */
    count?: number;
    /** Ticks until a lost one is replaced, at least 1. Omit it to never replace one. */
    return?: number;
}>;

/**
 * Why an entity left the world. `defeat`: damage took its last health.
 * `expire`: its `lifetime` ran out. `remove`: a `remove` effect took it, or its
 * owner left. The first cause in a tick wins.
 */
export type RemovalCause = 'defeat' | 'expire' | 'remove';

/**
 * What happens when an entity leaves the world. Each drop whose cause matches
 * rolls its own `chance`.
 */
export type Drop =
    /** Leaves a new entity behind. */
    | EntityDrop
    /** Changes a counter. */
    | CounterDrop;

/**
 * Leaves a new entity behind when an entity leaves the world. Each generation
 * takes one tick, so a chain never finishes inside a single step.
 *
 * @ideas loot; enemy that splits; explosion; chain reaction; egg that hatches
 * @example { on: 'defeat', kind: 'gem', offset: { x: 0, y: 1 }, chance: 0.25 }
 */
export type EntityDrop = Readonly<{
    /** The cause that triggers it. On a kind, `defeat` needs `health` and `expire` needs `lifetime`. */
    on: RemovalCause;
    /** The kind to place. */
    kind: string;
    /** Moves it from where its parent was. The result is kept inside the arena, even if the parent had left it. */
    offset?: Point;
    /** Launches it, in arena units per tick. */
    velocity?: Point;
    /** Probability of placing the entity. Omit it to always place it. */
    chance?: Chance;
}>;

/**
 * Changes a counter when an entity leaves the world for a matching cause.
 *
 * @ideas count defeats; gold for a kill; score for a defeat; lives lost; combo score
 * @example { on: 'defeat', counter: 'gold', amount: 3, times: 'combo' }
 */
export type CounterDrop = Readonly<{
    /** The cause that triggers it, with the same needs as in `EntityDrop`. */
    on: RemovalCause;
    /** A name declared in the spec's `counters`. */
    counter: string;
    /** How much to add. A negative amount subtracts. */
    amount: number;
    /** A counter to multiply `amount` by, as it stands at that moment. Drops apply in order, so an earlier one can raise it first. */
    times?: string;
    /** Probability of changing the counter. Omit it to always change it. */
    chance?: Chance;
}>;

/**
 * A kind's name, or a tag. A tag matches every entity whose kind lists it and
 * every entity with a status that grants it. The tag `launched` matches
 * whatever has a launch velocity now, so counting it tells when all lie still.
 * Rules that look for something
 * take a selector. Rules that create something take a kind's name.
 *
 * @ideas one rule for many enemies; elements such as fire and ice
 */
export type Selector = string;

/**
 * How often something happens when it could, from 0 to 1. Leave it out for
 * always. The spec's `seed` decides which times, so a run can be repeated.
 *
 * @ideas loot chance; critical hits; lucky pickups; unpredictable waves
 * @example 0.25
 */
export type Chance = number;

/**
 * Makes entities of another kind. A kind has at most one emitter, and each
 * status can add one.
 *
 * @ideas shooting; shots straight ahead; gun that fires only when an enemy is near; trap that opens when someone comes close; ship that fires the way it faces; bombs that drop; automatic weapon; turret; enemy nest; endless spawning; random spawns
 * @example { kind: 'bolt', cooldown: 10, aim: { target: 'enemy', range: 9, speed: 1 } }
 */
export type Emitter = Readonly<{
    /** The kind to make. */
    kind: string;
    /** Ticks between shots, and before the first one. At least 1. */
    cooldown: number;
    /** Rolled once the emitter is ready, has room and has a target if it needs one. A miss waits for another `cooldown`. */
    chance?: Chance;
    /**
     * Starts the new entity at a random spot along the arena's `edge` or
     * `anywhere` inside it. The default is the emitter's center.
     */
    place?: 'edge' | 'anywhere';
    /** Sends each one off straight ahead with this velocity, whatever is there. Not with `aim`. */
    velocity?: Point;
    /** Turns `velocity` to the left after the shooter itself last went left. Needs a `velocity`. */
    turns?: true;
    /** Holds a ready shot until a match is this near, and then fires as it always does. Not with `aim`, which waits by itself. */
    near?: Readonly<{
        /** What to wait for. */
        target: Selector;
        /** How near a match must be, center to center. Above 0. */
        range: number;
        /** Only what is ahead counts, as in `aim`. */
        within?: number;
    }>;
    /** Holds a ready shot until a match is in range of the emitter, then launches it from its starting place toward the match. Without `aim` or `velocity`, the new entity gets no launch velocity. */
    aim?: Readonly<{
        /** What to shoot at. */
        target: Selector;
        /** How near a match must be, center to center. Above 0. */
        range: number;
        /** The shot's launch speed, in arena units per tick. Above 0. */
        speed: number;
        /** Which match to pick. Defaults to `nearest`. */
        select?: TargetPolicy;
        /**
         * Only shoots at what is ahead: the most degrees to either side of the way
         * the shooter last moved, above 0 and up to 180. A match counts when any part
         * of it is in that cone, and the shot never leaves the cone. Before
         * the shooter moves, it faces right. Omit it to shoot all around.
         */
        within?: number;
    }>;
}>;

/**
 * Makes a kind a box in place of a circle. It never turns, and its corners are as
 * round as the kind's `radius`, so a small one gives it nearly square corners and
 * half its height makes it a pill. What meets a flat side bounces and is pushed
 * straight away from that side.
 *
 * @ideas brick; paddle; wall; platform; floor; train car; door; pinball flipper that doesn't turn; long shelf
 * @example { width: 3, height: 1 }
 */
export type Box = Readonly<{
    /** How wide it is, at least twice the `radius`, and less than the arena. */
    width: number;
    /** How tall it is, at least twice the `radius`, and less than the arena. */
    height: number;
}>;

/**
 * A kind of thing in the game, such as the hero, a bolt or a coin. Every
 * entity is a circle of one kind, or a box with round corners.
 *
 * @ideas player; enemy; bullet; pickup; hazard; wall that only bounces shots
 * @example { id: 'slime', radius: 1, tags: ['enemy'], health: 2, movement: [{ type: 'seek', target: 'hero', range: 30, speed: 0.1 }] }
 */
export type EntityKind = Readonly<{
    /** A unique name. Snapshots report it, so a renderer can pick a picture. */
    id: string;
    /** Size for contacts, in arena units, above 0. The circle must be narrower than the arena. */
    radius: number;
    /** Makes it a box of this size. The `radius` then rounds its corners. Ranges and orbits still measure from its center. */
    box?: Box;
    /** Traits that rules can name instead of this kind. A tag can't share a kind's name. */
    tags?: readonly string[];
    /** Ways to move, best first. The first that applies each tick wins. */
    movement?: readonly Movement[];
    /** How fast it turns to face the way it goes. Without it, at once. */
    turns?: Turns;
    /** Ticks until it expires, at least 1. Give shots one, because they can leave the arena. */
    lifetime?: number;
    /** Maximum and starting health, above 0. Without it, damage and healing do nothing. */
    health?: number;
    /** Shoots or releases other entities. */
    emitter?: Emitter;
    /** What it leaves behind, depending on why it left. */
    drops?: readonly Drop[];
    /** Helpers or equipment linked to it. */
    carries?: readonly Carry[];
    /**
     * Speed that a launched one loses each tick until it lies still. Needs an
     * `edge`, so that nothing comes to rest outside the arena.
     */
    friction?: number;
    /** With `bounce`, a launched one turns back at the arena's edge, where others fly out. */
    edge?: 'bounce';
    /**
     * Speed it gains each tick, along each axis, so it falls and keeps falling
     * faster. It only pulls while no movement rule applies, and the speed from
     * before comes back when the rule stops. A rule with an `axis` leaves the
     * other one to gravity, so the thing can walk or drive over hills. Whatever it pulls counts as
     * `launched`. To rest on something, a thing needs a solid
     * `push` and a `bounce` with a low `keep`.
     */
    gravity?: Point;
}>;

/**
 * A condition one entity can have for a while, given by an `apply` effect. It
 * changes nothing until the tick after it is applied. Several can be active at
 * once. It can also grant abilities, which makes it a power-up.
 *
 * @ideas power-up that adds a weapon, a shield or a new way to move; burning, poison or bleeding; slow or stop movement; speed boost; permanent upgrade during a run; fire that spreads; damage on a steady beat; sand or ice underfoot; grow or shrink; giant or tiny hero
 * @example { id: 'burning', duration: 36, tags: ['hot'], damage: { amount: 1, every: 12 } }
 */
export type Status = Readonly<{
    /** A unique name. Snapshots list it while it is active. */
    id: string;
    /** Ticks it lasts, at least 1. Applying it again restarts this. Omit it to last until cleared. */
    duration?: number;
    /** Tags the entity has while the status lasts. */
    tags?: readonly string[];
    /** Multiplies the speed of movement rules, from 0 to 10. Several statuses multiply together. Launch velocity and emitters are unaffected, so 0 stops steering but not shooting. */
    speed?: number;
    /**
     * Multiplies the `friction` of a launched one, from 0.01 to 100. Less than
     * 1 is slippery. It can't be 0, so that everything still comes to rest.
     */
    friction?: number;
    /**
     * Multiplies the radius, from 0.1 to 10, so it touches from farther away
     * or slips through gaps. Several statuses multiply together, up to nearly
     * the size of the arena. Ranges, orbits and what it carries keep their size.
     */
    size?: number;
    /** Takes health again and again, from entities that have health. */
    damage?: Readonly<{
        /** Health taken each time, above 0. */
        amount: number;
        /** Ticks between each time, at least 1. Renewing the status keeps the beat. */
        every: number;
    }>;
    /** Statuses that this one ends when it is applied. */
    clears?: readonly string[];
    /** Placed, after the kind's own drops, when an entity leaves with this status. */
    drops?: readonly Drop[];
    /**
     * Rules tried before the kind's own, newest status first. If none applies,
     * the kind's rules do. Rules that need an owner are skipped on an entity
     * that nothing carries.
     */
    movement?: readonly Movement[];
    /** Turns something that prowls back when it begins, in the middle of its next cell. */
    reverses?: true;
    /**
     * Fires as well as the kind's emitter, on its own cooldown, which starts
     * with the status. Applying the status again doesn't restart it. It can't
     * switch off the kind's own emitter.
     */
    emitter?: Emitter;
    /**
     * Entities it carries as well as the kind's own. They arrive with the
     * status and are removed when it ends, with their `remove` drops. Applying
     * the status again keeps the same ones. If they can catch this status
     * themselves, set `limits.entities`, because `chain` doesn't stop that.
     */
    carries?: readonly Carry[];
}>;

/**
 * Places one entity at a set time, or some time after a state begins. For endless spawning, give a kind that
 * stands still an `emitter`.
 *
 * @ideas starting layout; enemy waves; boss that arrives late; boss that appears at a score; carry wounds into the next room
 * @example { kind: 'slime', tick: 60, at: { x: 22, y: 2 } }
 */
export type Spawn = Readonly<{
    /** When it appears, counted from the start of `state` if it has one. 0 is the starting layout, or the moment the state begins. */
    tick: number;
    /** The kind to place. */
    kind: string;
    /** Where its center goes. The whole circle must be inside the arena. */
    at: Point;
    /** Launches it, in arena units per tick. Used whenever no movement rule applies. */
    velocity?: Point;
    /**
     * Appears only while the run is in this state, each time it begins. One
     * that is still to come when the state ends is called off.
     */
    state?: string;
    /** Starts with this much health, above 0 and at most the kind's own, such as what was left after the last room. */
    health?: number;
}>;

/** Which entity of a rule's pair an effect acts on: the `first` or the `second`. */
export type Side = 'first' | 'second';

/**
 * What a contact or proximity rule does to its pair, a timer to its `target`,
 * or a command to its `target` and what it names `with` it. Effects apply in listed order and each rolls its own `chance`.
 * `side` picks which entity, and a
 * side that was already removed is passed over.
 */
export type ContactEffect =
    /**
     * Adds `amount` to `counter`, even if an earlier effect removed a side. A
     * negative amount subtracts. With `times`, it adds `amount` multiplied by
     * another counter. Use `set` to put a counter back.
     *
     * @ideas score; coins; objective progress; chance to score; bonus coins; combo score; score multiplier
     * @example { type: 'add', counter: 'score', amount: 10, times: 'combo' }
     */
    | Readonly<{
          type: 'add';
          counter: string;
          amount: number;
          /** A counter to multiply `amount` by, as it stands at that moment. An earlier effect in the list can raise it first. */
          times?: string;
          /** Probability of changing the counter. Defaults to 1. */
          chance?: Chance;
      }>
    /**
     * Puts `counter` at the value `to`, whatever it was, even if an earlier
     * effect removed a side.
     *
     * @ideas reset a combo; lose a streak; empty a meter; drop what you carry
     * @example { type: 'set', counter: 'combo', to: 0 }
     */
    | Readonly<{
          type: 'set';
          counter: string;
          to: number;
          /** Probability of setting the counter. Defaults to 1. */
          chance?: Chance;
      }>
    /**
     * Takes that `side` out of the world at once.
     *
     * @ideas collect a pickup; use up a bullet
     * @example { type: 'remove', side: 'second' }
     */
    | Readonly<{
          type: 'remove';
          side: Side;
          /** Probability of removing the entity. Defaults to 1. */
          chance?: Chance;
      }>
    /**
     * `damage` takes `amount` health (above 0) from that `side` and defeats it at 0.
     * `heal` gives health back, up to the kind's maximum. At least one kind the
     * side can match needs `health`. The rest are passed over.
     *
     * @ideas attack; hazard; health potion
     * @example { type: 'damage', side: 'second', amount: 1 }
     */
    | Readonly<{
          type: 'damage' | 'heal';
          side: Side;
          amount: number;
          /** Probability of changing health. Defaults to 1. */
          chance?: Chance;
      }>
    /** Turns that `side`'s launch velocity around, on one `axis` or off the round shape. */
    | Bounce
    /** Sends that `side` off with a launch velocity of its own. */
    | Launch
    /**
     * Gives that `side` a `status`, from the next tick on.
     *
     * @ideas set on fire; freeze on hit; power-up that lasts a while
     * @example { type: 'apply', side: 'second', status: 'burning' }
     */
    | Readonly<{
          type: 'apply';
          side: Side;
          status: string;
          /** Probability of applying the status. Defaults to 1. */
          chance?: Chance;
      }>
    /**
     * Ends a `status` on that `side` at the end of the tick, however long it had
     * left. Does nothing if the side doesn't have it. If one tick both applies
     * and clears a status, the later effect wins. Anything the status carries
     * still arrives and leaves, with its `remove` drops.
     *
     * @ideas put out a fire; cure poison; lose a shield when hit; dispel a power-up
     * @example { type: 'clear', side: 'first', status: 'burning' }
     */
    | Readonly<{
          type: 'clear';
          side: Side;
          status: string;
          /** Probability of ending the status. Defaults to 1. */
          chance?: Chance;
      }>
    /**
     * Places `kind` where that `side` is, at the end of the tick. It has no
     * launch velocity, unless it has a `speed`.
     *
     * @ideas spark on a hit; puddle where a shot lands; trap that releases enemies; aim with a second thumb; twin-stick shooter; throw where you point
     * @example { type: 'spawn', side: 'second', kind: 'spark' }
     */
    | Readonly<{
          type: 'spawn';
          side: Side;
          kind: string;
          /**
           * Sends it off this fast, in arena units per tick, above 0. In a command it
           * goes where the order aims, as strongly as the aim is long, and the order
           * needs an aim. Elsewhere it goes straight away from the other side. Not in
           * a timer.
           */
          speed?: number;
          /** Probability of placing the entity. Defaults to 1. */
          chance?: Chance;
      }>
    /**
     * Turns that `side` into another `kind` at the end of the tick. It keeps
     * its place, statuses, owner, launch velocity and any damage it has taken,
     * down to 1 health. Its emitter and lifetime start again. If several rules
     * turn one entity in a tick, the last wins.
     *
     * @ideas build or upgrade a tower; evolve or transform; plant that grows; switch that flips; door that opens
     * @example { type: 'become', side: 'first', kind: 'knight' }
     */
    | Readonly<{
          type: 'become';
          side: Side;
          kind: string;
          /** Probability of changing the kind. Defaults to 1. */
          chance?: Chance;
      }>
    /**
     * Makes that `side` belong to the other at the end of the tick, and leave
     * with it. If the other belongs to something itself, it joins that leader.
     * Its launch ends, and `follow`, `orbit` and `around` rules start to work.
     * Something that already has an owner stays with it, also when that owner
     * turns into another kind. Not for timers, or commands without a `with`.
     *
     * @ideas recruit a follower; pick up a companion; snake that grows; collect a line of ducklings; crowd that gathers people; equipment you find
     * @example { type: 'join', side: 'second' }
     */
    | Readonly<{
          type: 'join';
          side: Side;
          /** Probability of joining. Defaults to 1. */
          chance?: Chance;
      }>
    /**
     * The two trade places at the end of the tick. Everything else about them
     * stays, such as their emitters' cooldowns. Does nothing if either is
     * removed in that tick or in an orbit. A contact that lasts trades them
     * again on every tick, so use it in a command or a proximity rule's
     * `enter`. Not for timers, or commands without a `with`.
     *
     * @ideas swap two towers; match-three swap; trade places with an enemy; switch party members; sliding puzzle; shuffle cups
     * @example { type: 'swap' }
     */
    | Readonly<{
          type: 'swap';
          /** Probability of trading places. Defaults to 1. */
          chance?: Chance;
      }>
    /** Moves that `side` away from the other, for walls, crowds and knockback. */
    | Push;

/**
 * Turns a launch velocity around where two things meet. Only things that come
 * closer bounce, so a touch that lasts doesn't turn them back again. Movement
 * rules are unaffected.
 *
 * @ideas pool balls; ball and paddle; pinball; brick breaker; ricochet; air hockey; bumper cars
 * @example { type: 'bounce', side: 'second', keep: 0.8 }
 */
export type Bounce = Readonly<{
    type: 'bounce';
    /** Which entity turns around. */
    side: Side;
    /** Probability of bouncing. Defaults to 1. */
    chance?: Chance;
    /**
     * Only flips the velocity along this axis, `x` or `y`. Omit it to bounce off the round
     * shape, at the angle where they met.
     */
    axis?: 'x' | 'y';
    /**
     * How much of the bounce this side takes, from 0 to 1. Defaults to 1,
     * which makes the other side a wall. Give both sides 0.5 and they trade
     * speed as equal balls do. More than 1 in all is scaled down. Not with an
     * `axis`.
     */
    share?: number;
    /**
     * How much of the speed at which they met is kept, from 0 to 1. Defaults
     * to 1. At 0 it doesn't come back at all, and only slides on along the
     * other side. Not with an `axis`.
     */
    keep?: number;
}>;

/**
 * Sends a side off with a launch velocity of `speed`, in place of any it had.
 * In a command it goes where the order aims, as strongly as the aim is long.
 * Elsewhere it goes straight away from the other side. A timer can't launch.
 * With `adds` it pushes on whatever speed the side has, so an order in every
 * tick is an engine, and a wide unseen circle is a gravity well, or a wind if it has a `way`.
 *
 * @ideas flick; slingshot; golf putt; pool cue; pinball bumper; spring; trampoline; rocket engine; jetpack; thrust; fan or geyser; gravity well; planet that pulls; tractor beam; whirlpool; tornado; wind that bends shots; river current; conveyor belt; boost pad
 * @example { type: 'launch', side: 'first', speed: 2 }
 */
export type Launch = Readonly<{
    type: 'launch';
    /** Which entity is sent off. */
    side: Side;
    /** Arena units per tick, above 0. With `adds` it can be negative, which pulls instead. */
    speed: number;
    /** Adds to the launch velocity it has, in place of replacing it. */
    adds?: true;
    /** Goes clockwise around the other side, not away from it. With `adds`, a negative `speed` goes the other way. With a pull beside it, that is a whirlpool. */
    around?: true;
    /**
     * Goes this way, wherever the other side is, such as `{ x: 1, y: 0 }` for a wind to the right.
     * Only its direction counts, not how long it is. Not with `around`, or in a command.
     */
    way?: Point;
    /** Probability of launching. Defaults to 1. */
    chance?: Chance;
}>;

/**
 * Moves one side straight away from the other at the end of the tick, so
 * things can be solid, crowd together and be knocked back. It moves a thing
 * once and leaves its launch velocity alone.
 *
 * @ideas walls; obstacles; solid enemies; crowds; shoving; knockback; blast waves; magnets; black holes; wind or current that carries a steered hero; moving walkway
 * @example { type: 'push', side: 'second', distance: 1.5 }
 */
export type Push = Readonly<{
    type: 'push';
    /** Which entity moves. */
    side: Side;
    /** Probability of pushing. A push with a chance below 1 does not act as a solid obstacle to knockback. */
    chance?: Chance;
    /**
     * How much of the overlap this side gives way by, from 0 to 1. Defaults
     * to 1, which makes the other side a wall. Give both sides 0.5 to share
     * it. Less than 1 in all is softer, and more than 1 is scaled down.
     */
    share?: number;
    /**
     * Moves it this much farther, for knockback. A negative distance pulls it
     * instead, never past the other's center. Defaults to 0.
     */
    distance?: number;
    /**
     * Sends the `distance` this way, wherever the other side is, such as `{ x: 1, y: 0 }` for a
     * wind to the right. Only its direction counts, not how long it is. Needs a `distance` above 0.
     * With a `share` of 0 on a wide unseen circle, it carries along whoever is steered, in every tick.
     */
    way?: Point;
}>;

/**
 * Acts on every pair of overlapping circles, on every tick they overlap. They
 * overlap when their centers are no farther apart than both `radius` values
 * together. A `box` counts from its nearest side. A fast pair that crosses during a tick also counts. A
 * pair that should be hit once needs a `remove` effect, or a proximity rule. A
 * rule that names two different tags runs twice for a pair in which both
 * entities have both tags, once each way.
 *
 * @ideas collision; bullet hits enemy; walk over a coin; aura that acts every tick; soft landing or crash; fall damage; smash through at speed; ability that has to be found first; lock that needs three keys
 * @example { first: 'bolt', second: 'enemy', effects: [{ type: 'remove', side: 'first' }, { type: 'damage', side: 'second', amount: 1 }] }
 */
export type Contact = Readonly<{
    /** What the first side matches. */
    first: Selector;
    /** What the second side matches. */
    second: Selector;
    /** Limits the rule to ticks that start in this state. */
    state?: string;
    /**
     * Limits the rule to how fast the two moved against each other in this
     * tick, in arena units, whether steered or launched. A `push` doesn't
     * count, because it moves things after the contacts. It is the speed before
     * any effect of the tick, so the order of rules doesn't change it. Give at
     * least one of the two. An orbit counts as standing still.
     */
    speed?: Readonly<{
        /** Only faster than this, 0 or more. */
        above?: number;
        /** Only this fast or slower, 0 or more. */
        atMost?: number;
    }>;
    /**
     * Limits the rule to while this holds, such as a counter that says what the player has found.
     * It is asked before any contact of the tick acts, so the order of rules doesn't change it.
     */
    when?: Condition;
    /** What happens, in order. */
    effects: readonly ContactEffect[];
}>;

/**
 * Acts once when a pair comes into range and once when it parts again. If one
 * of them leaves the world, or loses the tag that matched it, `leave` doesn't
 * run. It acts again on each new approach. For something that works only once,
 * add a `remove` effect. Unlike a contact, it can't be limited to one state.
 *
 * @ideas trap that springs when you come near; checkpoint; bonus for a near miss; one hit per approach
 * @example { first: 'hero', second: 'shrine', range: 3, enter: [{ type: 'heal', side: 'first', amount: 2 }] }
 */
export type Proximity = Readonly<{
    /** What the first side matches. */
    first: Selector;
    /** What the second side matches. */
    second: Selector;
    /** How near counts, center to center. Above 0. Exactly `range` is in. */
    range: number;
    /** What happens when the pair comes into range. */
    enter?: readonly ContactEffect[];
    /** What happens when the pair is out of range again. */
    leave?: readonly ContactEffect[];
}>;

/**
 * Something the player can order one entity to do. Give it with the
 * simulation's [`order`](#createsimulation), and ask `can` whether it would
 * work now. The pointer isn't involved.
 *
 * With a `with` it takes two things, such as two towers that trade places.
 *
 * @ideas shop; build, upgrade or sell; tower defense; button that uses an ability; swap a weapon; tap one thing and then another; heal a chosen friend; merge two pieces
 * @example { id: 'build', target: 'pad', cost: { counter: 'gold', amount: 8 }, effects: [{ type: 'become', side: 'first', kind: 'tower' }] }
 */
export type Command = Readonly<{
    /** A unique name, which the order uses. */
    id: string;
    /** What the order can be given to. */
    target: Selector;
    /** A second thing that the order must name, as its own `with`. It is side `second`, and can't be the target itself. */
    with?: Selector;
    /** Only works in this state. */
    state?: string;
    /** Taken from a counter. The order does nothing if there isn't enough. */
    cost?: Readonly<{
        /** The counter that pays. */
        counter: string;
        /** How much it takes, above 0. */
        amount: number;
    }>;
    /** What happens to the target, in order. It is side `first`. Without a `with` there is no `second`, and `bounce`, `join`, `push` and `swap` aren't allowed. */
    effects: readonly ContactEffect[];
}>;

/**
 * Acts at set times. Without a `target` it can only change counters. With one,
 * it does its effects to every matching entity. To place something at a set
 * time and point, use the spec's `spawns`.
 *
 * @ideas countdown; clock; score that grows while you survive; wave number; every enemy speeds up after a while; hunger or poison that hurts on a beat; income from each building
 * @example { at: 100, target: 'enemy', effects: [{ type: 'apply', side: 'first', status: 'enraged' }] }
 */
export type Timer = Readonly<{
    /** The first tick it fires, from 1. Counted from the start of `state` if it has one. */
    at: number;
    /** Ticks between repeats, at least 1. Omit it to fire once. */
    every?: number;
    /** Only runs in this state. It starts over each time the state begins. */
    state?: string;
    /** Runs `effects` once for each entity that matches when the timer fires, so an `add` counts once per entity. */
    target?: Selector;
    /** What happens, in order. The target is side `first`, there is no `second`, and `bounce`, `join`, `push` and `swap` aren't allowed. Without a `target`, only `add` and `set`, which run once. */
    effects: readonly ContactEffect[];
}>;

/** What a transition, an outcome or a contact waits for. Each takes exactly one. */
export type Condition =
    /**
     * True from tick `atLeast` on. The first it can name is 1.
     *
     * @ideas time limit; survive for a while
     * @example { type: 'tick', atLeast: 720 }
     */
    | Readonly<{ type: 'tick'; atLeast: number }>
    /**
     * Compares `counter` with `value`. The `comparison` is `at-least` or
     * `at-most`, and both include the value itself.
     *
     * @ideas reach a score; run out of lives
     * @example { type: 'counter', counter: 'coins', comparison: 'at-least', value: 10 }
     */
    | Readonly<{
          type: 'counter';
          counter: string;
          comparison: 'at-least' | 'at-most';
          value: number;
      }>
    /**
     * Counts living entities that match `of`, and spawns still to come, so
     * `at-most` 0 means a wave is cleared and not that it hasn't begun. The
     * spawns are those of the current state, and those without a state. The
     * `comparison` is `at-least` or `at-most`, and both include `value`, a
     * whole number.
     *
     * @ideas wave cleared; every enemy defeated; too many enemies; last one standing
     * @example { type: 'count', of: 'enemy', comparison: 'at-most', value: 0 }
     */
    | Readonly<{
          type: 'count';
          of: Selector;
          comparison: 'at-least' | 'at-most';
          value: number;
      }>;

/**
 * Moves the run from one state to another. At most one fires per tick, the
 * first in the list that applies. States only affect contacts with a `state`,
 * spawns, timers and commands with one, transitions and outcomes. Movement,
 * emitters and proximity ignore them.
 *
 * @ideas phases of a run; pick up, then deliver; goal that unlocks later; several goals in order
 * @example { from: 'pickup', to: 'deliver', when: { type: 'counter', counter: 'carried', comparison: 'at-least', value: 1 } }
 */
export type Transition = Readonly<{
    /** The state it leaves. Omit it to leave any state. */
    from?: string;
    /** The state it enters. */
    to: string;
    /** What it waits for. */
    when: Condition;
}>;

/**
 * Ends the run. The first in the list whose condition holds decides the
 * result.
 *
 * @ideas win; lose; game over
 * @example { result: 'won', when: { type: 'state', state: 'done' } }
 */
export type Outcome = Readonly<{
    /** How the run ended: `won` or `lost`. */
    result: 'won' | 'lost';
    /** What it waits for: a condition, or a `type` of `state` that names the `state` the run must be in. */
    when: Condition | Readonly<{ type: 'state'; state: string }>;
}>;

/**
 * Stops combined rules from growing without end. Births past a limit are
 * skipped. Scheduled spawns are always placed, but what they carry can be
 * skipped. Without `limits`, at most 1000 entities are alive at once.
 *
 * @ideas cap on enemies; end to a chain reaction
 * @example { entities: 120, chain: 6 }
 */
export type Limits = Readonly<{
    /** Most entities alive at once, at least 1. Defaults to 1000. */
    entities?: number;
    /** Most births in a row that each came from the one before, at least 1. A shot counts the same as whatever fired it. */
    chain?: number;
}>;

/**
 * A whole game's rules as plain data, the same as decoded JSON. Unknown
 * fields, functions and class instances are refused. Times count ticks in
 * whole numbers, except an orbit's `period`.
 *
 * @plain
 */
export type GameSpec = Readonly<{
    /** Always 1. */
    version: 1;
    /**
     * A nonnegative whole number that decides every `chance` and random `place`.
     * With the same spec and inputs, the run repeats. Defaults to 0.
     */
    seed?: number;
    /** The size of the play area, in arena units. */
    arena: Readonly<{
        /** From left to right, above 0. */
        width: number;
        /** From top to bottom, above 0. */
        height: number;
        /**
         * Joins the left and right edges, so the world goes round. It names the
         * player's kind or tag. Everything else is kept within half a world of
         * the player, so whatever is near the player touches, seeks and aims
         * across the seam as anywhere. On the far side, half a world away,
         * two neighbors can be a whole world apart. Places then run on past
         * 0 and the width. Not with a `path` or a `route`, and give shots a
         * `lifetime`, because they never leave.
         *
         * @ideas world that loops; planet you can fly around; endless scrolling; asteroids that come back
         */
        loops?: Selector;
        /**
         * With `loops`, joins the top and bottom edges too, so the world goes
         * on in every direction.
         *
         * @ideas endless space; asteroid field; open sea; arena without walls
         */
        loopsY?: true;
    }>;
    /** Every counter's name and starting value. Use `{}` for none. */
    counters: Readonly<Record<string, number>>;
    /** The run's states: at least one, each with its own name. It starts in the first. */
    states?: readonly string[];
    /** Caps on how much the rules can create. */
    limits?: Limits;
    /** Conditions that `apply` effects can give. */
    statuses?: readonly Status[];
    /** Routes that kinds can walk with a `path` movement rule. */
    paths?: readonly Path[];
    /** Every kind of thing in the game. */
    kinds: readonly EntityKind[];
    /** What appears, when and where. */
    spawns: readonly Spawn[];
    /** Rules for circles that overlap. */
    contacts: readonly Contact[];
    /** Rules for pairs that come into range or part. */
    proximity?: readonly Proximity[];
    /** What the player can order entities to do. */
    commands?: readonly Command[];
    /** Counter changes at set times. */
    timers?: readonly Timer[];
    /** Moves between states. */
    transitions?: readonly Transition[];
    /** How the run is won or lost. Without a match, it never ends. */
    outcomes: readonly Outcome[];
}>;

/** Pass the value that was refused, if any, so the message can show it. */
function invalid(path: string, expected: string, ...refused: unknown[]): never {
    const found = refused.length ? `, but ${describe(refused[0])}` : '';
    throw new TypeError(
        `Invalid GameSpec at ${path}: expected ${expected}${found}`,
    );
}

function describe(value: unknown): string {
    if (value === undefined) return 'it is missing';
    if (typeof value === 'string')
        return `got ${JSON.stringify(shorten(value))}`;
    if (Array.isArray(value)) return 'got an array';
    if (value !== null && typeof value === 'object') return 'got an object';
    if (typeof value === 'function') return 'got a function';
    if (typeof value === 'bigint') return `got ${value}n`;
    return `got ${String(value)}`;
}

function shorten(text: string): string {
    return text.length > 40 ? `${text.slice(0, 40)}…` : text;
}

/** `a declared counter (coins or score)`, so a wrong name can be fixed from the message alone. */
function oneOf(what: string, names: Iterable<string>): string {
    const all = [...names].map(shorten);
    if (all.length === 0) return `${what}, and none are declared`;
    const more = all.length > 20 ? `, or ${all.length - 20} more` : '';
    return `${what} (${
        more ? all.slice(0, 20).join(', ') + more : either(all)
    })`;
}

function either(names: readonly string[]): string {
    const [last, ...others] = [...names].reverse();
    return others.length ? `${others.reverse().join(', ')} or ${last}` : last;
}

function record(
    value: unknown,
    path: string,
    keys?: readonly string[],
): Record<string, unknown> {
    if (value === null || typeof value !== 'object')
        invalid(path, 'a plain object', value);
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null)
        invalid(path, 'a plain object');
    for (const key of Reflect.ownKeys(value)) {
        const property = Object.getOwnPropertyDescriptor(value, key);
        if (
            typeof key !== 'string' ||
            !property?.enumerable ||
            !('value' in property)
        ) {
            invalid(path, 'plain data properties');
        }
        if (keys && !keys.includes(key))
            invalid(`${path}.${key}`, oneOf('a known field', keys));
    }
    return Object.assign(Object.create(null), value);
}

function list<T>(
    value: unknown,
    path: string,
    read: (item: unknown, path: string) => T,
): T[] {
    if (
        !Array.isArray(value) ||
        Object.getPrototypeOf(value) !== Array.prototype
    )
        invalid(
            path,
            value === undefined
                ? 'a plain array, which may be empty'
                : 'a plain array',
            value,
        );
    if (Reflect.ownKeys(value).length !== value.length + 1)
        invalid(path, 'a dense array with only indexed entries');
    return Array.from({ length: value.length }, (_, index) => {
        const itemPath = `${path}[${index}]`;
        const entry = Object.getOwnPropertyDescriptor(value, index);
        if (!entry?.enumerable || !('value' in entry))
            invalid(itemPath, 'a plain data entry');
        return read(entry.value, itemPath);
    });
}

function optionalList<T>(
    value: unknown,
    path: string,
    read: (item: unknown, path: string) => T,
): T[] {
    return value === undefined ? [] : list(value, path, read);
}

function number(value: unknown, path: string, positive = false): number {
    if (
        typeof value !== 'number' ||
        !Number.isFinite(value) ||
        (positive && value <= 0)
    ) {
        invalid(
            path,
            positive ? 'a positive finite number' : 'a finite number',
            value,
        );
    }
    // Larger values could overflow during play into positions that aren't numbers.
    if (Math.abs(value) > Number.MAX_SAFE_INTEGER)
        invalid(path, 'a number within the safe integer range');
    return value;
}

function tick(value: unknown, path: string, minimum: number): number {
    if (
        typeof value !== 'number' ||
        !Number.isSafeInteger(value) ||
        value < minimum
    ) {
        invalid(path, `an integer >= ${minimum}`, value);
    }
    return value;
}

function name(value: unknown, path: string): string {
    if (typeof value !== 'string' || value.trim() === '')
        invalid(path, 'a nonempty name', value);
    return value;
}

function choice<T extends string>(
    value: unknown,
    path: string,
    choices: readonly T[],
): T {
    return (
        choices.find((candidate) => candidate === value) ??
        invalid(path, either(choices), value)
    );
}

function point(value: unknown, path: string): Point {
    const { x, y } = record(value, path, ['x', 'y']);
    return { x: number(x, `${path}.x`), y: number(y, `${path}.y`) };
}

/** A signed value that sets a direction, so zero means nothing. */
function nonzero(value: unknown, path: string, expected: string): number {
    const result = number(value, path);
    if (result === 0) invalid(path, expected);
    return result;
}

/** Bounded because extreme values would overflow into positions that aren't numbers. */
function readOrbit(distance: unknown, period: unknown, path: string) {
    const orbit = {
        distance: number(distance, `${path}.distance`, true),
        period: number(period, `${path}.period`),
    };
    if (orbit.distance > 1_000_000)
        invalid(`${path}.distance`, 'at most 1000000');
    if (Math.abs(orbit.period) < 1)
        invalid(`${path}.period`, 'at least 1 tick, or at most -1');
    return orbit;
}

function degrees(value: unknown, path: string, most: number): number {
    const result = number(value, path, true);
    if (result > most) invalid(path, `at most ${most} degrees`, value);
    return result;
}

function readFacing(value: unknown, path: string): Turns {
    const { most, backs } = record(value, path, ['most', 'backs']);
    const turns = { most: degrees(most, `${path}.most`, 180) };
    if (backs === undefined) return turns;
    const { within, ticks } = record(backs, `${path}.backs`, [
        'within',
        'ticks',
    ]);
    return {
        ...turns,
        backs: {
            within: degrees(within, `${path}.backs.within`, 90),
            ticks: tick(ticks, `${path}.backs.ticks`, 1),
        },
    };
}

function selection(value: unknown, path: string) {
    return value === undefined ? {} : { select: choice(value, path, POLICIES) };
}

function readRoute(route: unknown, path: string): { route?: true } {
    if (route !== undefined && route !== true)
        invalid(`${path}.route`, 'true, or nothing', route);
    return route ? { route } : {};
}

/** The axis that a rule keeps to, which a way around things would leave. */
function readAxis(axis: unknown, route: unknown, path: string) {
    if (axis === undefined) return {};
    if (route) invalid(`${path}.axis`, 'nothing, next to route', axis);
    return { axis: choice<'x' | 'y'>(axis, `${path}.axis`, ['x', 'y']) };
}

function readMovement(value: unknown, path: string): Movement {
    const { type } = record(value, path);
    switch (type) {
        case 'pointer': {
            const { speed, route, axis } = record(value, path, [
                'type',
                'speed',
                'route',
                'axis',
            ]);
            return {
                type,
                speed: number(speed, `${path}.speed`, true),
                ...readRoute(route, path),
                ...readAxis(axis, route, path),
            };
        }
        case 'patrol': {
            const { axis, speed } = record(value, path, [
                'type',
                'axis',
                'speed',
            ]);
            return {
                type,
                axis: choice(axis, `${path}.axis`, ['x', 'y']),
                speed: nonzero(speed, `${path}.speed`, 'a nonzero speed'),
            };
        }
        case 'march': {
            const { speed, drops, together, turns, hurry } = record(
                value,
                path,
                ['type', 'speed', 'drops', 'together', 'turns', 'hurry'],
            );
            if (hurry !== undefined && together === undefined)
                invalid(`${path}.together`, 'a tag, because hurry needs it');
            const fast =
                hurry === undefined ? 1 : number(hurry, `${path}.hurry`, true);
            if (fast < 1) invalid(`${path}.hurry`, 'at least 1', hurry);
            return {
                type,
                speed: nonzero(speed, `${path}.speed`, 'a nonzero speed'),
                drops: number(drops, `${path}.drops`, true),
                ...(together !== undefined && {
                    together: name(together, `${path}.together`),
                }),
                ...(turns !== undefined && {
                    turns: name(turns, `${path}.turns`),
                }),
                ...(hurry !== undefined && { hurry: fast }),
            };
        }
        case 'prowl': {
            const fields = record(value, path, [
                'type',
                'speed',
                'cell',
                'walls',
                'target',
                'ahead',
                'mirror',
                'beyond',
                'corners',
                'apart',
            ]);
            const { target, ahead, mirror, beyond, corners, apart } = fields;
            if (target === undefined)
                for (const key of ['ahead', 'mirror', 'beyond'])
                    if (fields[key] !== undefined)
                        invalid(
                            `${path}.target`,
                            `whom to chase, because ${key} needs it`,
                        );
            if (target !== undefined && corners !== undefined)
                invalid(`${path}.corners`, 'nothing, next to target', corners);
            const places =
                corners === undefined
                    ? undefined
                    : list(corners, `${path}.corners`, point);
            if (places?.length === 0)
                invalid(`${path}.corners`, 'at least one place');
            if (
                ahead !== undefined &&
                !(Number.isInteger(ahead) && Number(ahead) >= 0)
            )
                invalid(`${path}.ahead`, 'a whole number from 0', ahead);
            return {
                type,
                speed: number(fields.speed, `${path}.speed`, true),
                cell: number(fields.cell, `${path}.cell`, true),
                walls: name(fields.walls, `${path}.walls`),
                ...(target !== undefined && {
                    target: name(target, `${path}.target`),
                }),
                ...(ahead !== undefined && { ahead: Number(ahead) }),
                ...(mirror !== undefined && {
                    mirror: name(mirror, `${path}.mirror`),
                }),
                ...(beyond !== undefined && {
                    beyond: number(beyond, `${path}.beyond`, true),
                }),
                ...(places && { corners: places }),
                ...(apart !== undefined && {
                    apart: name(apart, `${path}.apart`),
                }),
            };
        }
        case 'path': {
            const fields = record(value, path, ['type', 'path', 'speed']);
            return {
                type,
                path: name(fields.path, `${path}.path`),
                speed: number(fields.speed, `${path}.speed`, true),
            };
        }
        case 'flee':
        case 'seek': {
            const { target, range, speed, select, around, route, axis, rolls } =
                record(value, path, [
                    'type',
                    'target',
                    'range',
                    'speed',
                    'select',
                    'around',
                    'axis',
                    ...(type === 'seek' ? ['route', 'rolls'] : []),
                ]);
            if (rolls !== undefined && axis !== 'x')
                invalid(`${path}.axis`, 'x, because rolls needs it', axis);
            return {
                type,
                target: name(target, `${path}.target`),
                range: number(range, `${path}.range`, true),
                speed: number(speed, `${path}.speed`, true),
                ...selection(select, `${path}.select`),
                ...(around === undefined
                    ? {}
                    : {
                          around: choice(around, `${path}.around`, [
                              'owner',
                          ] as const),
                      }),
                ...readRoute(route, path),
                ...readAxis(axis, route, path),
                ...(rolls !== undefined && {
                    rolls: number(rolls, `${path}.rolls`, true),
                }),
            };
        }
        case 'follow': {
            const { distance, speed, trail } = record(value, path, [
                'type',
                'distance',
                'speed',
                'trail',
            ]);
            if (trail !== undefined && trail !== true)
                invalid(`${path}.trail`, 'true, or nothing', trail);
            return {
                type,
                distance: number(distance, `${path}.distance`, true),
                speed: number(speed, `${path}.speed`, true),
                ...(trail && { trail }),
            };
        }
        case 'orbit': {
            const { distance, period } = record(value, path, [
                'type',
                'distance',
                'period',
            ]);
            return { type, ...readOrbit(distance, period, path) };
        }
        case 'mount': {
            const fields = record(value, path, ['type', 'ahead', 'aside']);
            const read = (name: 'ahead' | 'aside') => {
                if (fields[name] === undefined) return {};
                const far = number(fields[name], `${path}.${name}`);
                if (Math.abs(far) > 1_000_000)
                    invalid(`${path}.${name}`, 'at most 1000000 either way');
                return { [name]: far };
            };
            return { type, ...read('ahead'), ...read('aside') };
        }
        default:
            return invalid(
                `${path}.type`,
                'pointer, patrol, march, prowl, path, flee, seek, follow, orbit or mount',
                type,
            );
    }
}

function readChance(value: unknown, path: string): { chance?: Chance } {
    if (value === undefined) return {};
    const chance = number(value, path);
    if (chance < 0 || chance > 1) invalid(path, 'a chance from 0 to 1');
    return { chance };
}

function readDrop(value: unknown, path: string): Drop {
    const reward = Object.hasOwn(record(value, path), 'counter');
    const { on, kind, offset, velocity, counter, amount, times, chance } =
        record(
            value,
            path,
            reward
                ? ['on', 'counter', 'amount', 'times', 'chance']
                : ['on', 'kind', 'offset', 'velocity', 'chance'],
        );
    const cause = choice(on, `${path}.on`, ['defeat', 'expire', 'remove']);
    if (reward)
        return {
            on: cause,
            counter: name(counter, `${path}.counter`),
            amount: number(amount, `${path}.amount`),
            ...(times === undefined
                ? {}
                : { times: name(times, `${path}.times`) }),
            ...readChance(chance, `${path}.chance`),
        };
    return {
        on: cause,
        kind: name(kind, `${path}.kind`),
        ...(offset === undefined
            ? {}
            : { offset: point(offset, `${path}.offset`) }),
        ...(velocity === undefined
            ? {}
            : { velocity: point(velocity, `${path}.velocity`) }),
        ...readChance(chance, `${path}.chance`),
    };
}

function readCarry(value: unknown, path: string): Carry {
    const fields = record(value, path, ['kind', 'count', 'return']);
    if (typeof fields.count === 'number' && fields.count > 100)
        invalid(`${path}.count`, 'at most 100');
    return {
        kind: name(fields.kind, `${path}.kind`),
        ...(fields.count === undefined
            ? {}
            : { count: tick(fields.count, `${path}.count`, 1) }),
        ...(fields.return === undefined
            ? {}
            : { return: tick(fields.return, `${path}.return`, 1) }),
    };
}

function readTurns(turns: unknown, path: string): { turns?: true } {
    if (turns === undefined) return {};
    if (turns !== true) invalid(`${path}.turns`, 'true, or nothing', turns);
    return { turns: true };
}

function readNear(value: unknown, path: string) {
    const { target, range, within } = record(value, path, [
        'target',
        'range',
        'within',
    ]);
    return {
        target: name(target, `${path}.target`),
        range: number(range, `${path}.range`, true),
        ...readWithin(within, path),
    };
}

/** Half a cone, in degrees. */
function readWithin(value: unknown, path: string): { within?: number } {
    if (value === undefined) return {};
    const within = number(value, `${path}.within`, true);
    if (within > 180)
        invalid(`${path}.within`, 'at most 180, which is all around', within);
    return { within };
}

function readEmitter(value: unknown, path: string): Emitter {
    const { kind, cooldown, chance, place, velocity, turns, near, aim } =
        record(value, path, [
            'kind',
            'cooldown',
            'chance',
            'place',
            'velocity',
            'turns',
            'near',
            'aim',
        ]);
    const emitter = {
        kind: name(kind, `${path}.kind`),
        cooldown: tick(cooldown, `${path}.cooldown`, 1),
        ...readChance(chance, `${path}.chance`),
        ...(place === undefined
            ? {}
            : {
                  place: choice(place, `${path}.place`, [
                      'edge',
                      'anywhere',
                  ] as const),
              }),
        ...(velocity !== undefined && {
            velocity: point(velocity, `${path}.velocity`),
        }),
        ...readTurns(turns, path),
        ...(near !== undefined && { near: readNear(near, `${path}.near`) }),
    };
    if (turns && velocity === undefined)
        invalid(`${path}.velocity`, 'a velocity, because turns needs one');
    if (aim === undefined) return emitter;
    if (velocity !== undefined)
        invalid(`${path}.velocity`, 'nothing, next to aim', velocity);
    if (near !== undefined)
        invalid(`${path}.near`, 'nothing, next to aim', near);
    const { target, range, speed, select, within } = record(
        aim,
        `${path}.aim`,
        ['target', 'range', 'speed', 'select', 'within'],
    );
    return {
        ...emitter,
        aim: {
            target: name(target, `${path}.aim.target`),
            range: number(range, `${path}.aim.range`, true),
            speed: number(speed, `${path}.aim.speed`, true),
            ...selection(select, `${path}.aim.select`),
            ...readWithin(within, `${path}.aim`),
        },
    };
}

/** The tag that the engine gives to whatever has a launch velocity. */
export const LAUNCHED = 'launched' satisfies Selector;

/** A name that a spec gives, which can't be one the engine uses. */
function ownName(value: unknown, path: string): string {
    if (value === LAUNCHED)
        invalid(path, 'a name other than launched, which the engine gives');
    return name(value, path);
}

function readBounce(
    fields: Record<string, unknown>,
    side: Side,
    path: string,
): Bounce {
    const part = (key: 'share' | 'keep') => {
        if (fields[key] === undefined) return {};
        if (fields.axis !== undefined)
            invalid(`${path}.${key}`, 'a bounce without an axis');
        const value = number(fields[key], `${path}.${key}`);
        if (value < 0 || value > 1) invalid(`${path}.${key}`, 'from 0 to 1');
        return { [key]: value };
    };
    return {
        type: 'bounce',
        side,
        ...(fields.axis === undefined
            ? {}
            : {
                  axis: choice(fields.axis, `${path}.axis`, [
                      'x',
                      'y',
                  ] as const),
              }),
        ...part('share'),
        ...part('keep'),
    };
}

function readPush(
    { share = 1, distance = 0, way }: Record<string, unknown>,
    side: Side,
    path: string,
): Push {
    const push = {
        type: 'push',
        side,
        share: number(share, `${path}.share`),
        distance: number(distance, `${path}.distance`),
        ...(way === undefined ? {} : { way: readWay(way, `${path}.way`) }),
    } as const;
    if (push.share < 0 || push.share > 1)
        invalid(`${path}.share`, 'a share of the overlap from 0 to 1');
    if (Math.abs(push.distance) > 1_000_000)
        invalid(`${path}.distance`, 'at most 1000000 either way');
    if (push.share === 0 && push.distance === 0)
        invalid(path, 'a push that moves something');
    if (way !== undefined && push.distance <= 0)
        invalid(`${path}.distance`, 'above 0 for a push with a way', distance);
    return push;
}

function readGravity(value: unknown, path: string): Point {
    const gravity = point(value, path);
    if (gravity.x === 0 && gravity.y === 0)
        invalid(path, 'a pull along at least one axis');
    // Bounded, because the speed grows on every tick.
    if (Math.max(Math.abs(gravity.x), Math.abs(gravity.y)) > 1000)
        invalid(path, 'at most 1000 either way');
    return gravity;
}

/** A direction, one long. */
function readWay(value: unknown, path: string): Point {
    const { x, y } = point(value, path);
    const long = Math.max(Math.abs(x), Math.abs(y));
    if (long === 0) invalid(path, 'a direction along at least one axis');
    // Made smaller first, so that no huge number overflows.
    const by = Math.sqrt((x / long) ** 2 + (y / long) ** 2);
    return { x: x / long / by, y: y / long / by };
}

function readLaunch(
    fields: Record<string, unknown>,
    side: Side,
    path: string,
): Launch {
    const { speed, adds, around, way } = fields;
    if (around !== undefined && around !== true)
        invalid(`${path}.around`, 'true, or nothing', around);
    if (way !== undefined && around)
        invalid(`${path}.way`, 'no way together with around');
    const turned = {
        ...(around ? { around: true as const } : {}),
        ...(way === undefined ? {} : { way: readWay(way, `${path}.way`) }),
    };
    if (adds === undefined)
        return {
            type: 'launch',
            side,
            speed: number(speed, `${path}.speed`, true),
            ...turned,
        };
    if (adds !== true) invalid(`${path}.adds`, 'true, or nothing', adds);
    return {
        type: 'launch',
        side,
        speed: nonzero(speed, `${path}.speed`, 'a nonzero speed'),
        adds,
        ...turned,
    };
}

function readContactSpeed(value: unknown, path: string): Contact['speed'] {
    const fields = record(value, path, ['above', 'atMost']);
    const read = (key: 'above' | 'atMost') => {
        if (fields[key] === undefined) return undefined;
        const limit = number(fields[key], `${path}.${key}`);
        if (limit < 0) invalid(`${path}.${key}`, 'a speed of 0 or more', limit);
        return limit;
    };
    const above = read('above');
    const atMost = read('atMost');
    if (above === undefined && atMost === undefined)
        invalid(path, '`above`, `atMost` or both');
    if (above !== undefined && atMost !== undefined && above >= atMost)
        invalid(`${path}.atMost`, 'more than `above`', atMost);
    return {
        ...(above !== undefined && { above }),
        ...(atMost !== undefined && { atMost }),
    };
}

/**
 * Checks decoded data and returns a detached copy. Throws a `TypeError` that
 * names the field and what it expected, such as `Invalid GameSpec at
 * kinds[0].radius: expected a positive finite number`. `createSimulation`
 * calls this for you. Call it alone to check a generated spec.
 */
export function parseGameSpec(value: unknown): GameSpec {
    const spec = record(value, 'spec', [
        'version',
        'seed',
        'arena',
        'counters',
        'states',
        'limits',
        'statuses',
        'paths',
        'kinds',
        'spawns',
        'contacts',
        'proximity',
        'commands',
        'timers',
        'transitions',
        'outcomes',
    ]);
    if (spec.version !== 1) invalid('version', '1', spec.version);
    const seed =
        spec.seed === undefined ? {} : { seed: tick(spec.seed, 'seed', 0) };
    const arena = record(spec.arena, 'arena', [
        'width',
        'height',
        'loops',
        'loopsY',
    ]);
    const width = number(arena.width, 'arena.width', true);
    const height = number(arena.height, 'arena.height', true);
    const loops =
        arena.loops === undefined
            ? undefined
            : name(arena.loops, 'arena.loops');
    if (arena.loopsY !== undefined && arena.loopsY !== true)
        invalid('arena.loopsY', 'true, or nothing', arena.loopsY);
    if (arena.loopsY && loops === undefined)
        invalid(
            'arena.loops',
            'the kind of the player, because loopsY needs it',
        );
    const counters = Object.fromEntries(
        Object.entries(record(spec.counters, 'counters')).map(
            ([key, value]) => [
                name(key, 'counters'),
                number(value, `counters.${key}`),
            ],
        ),
    );
    const states =
        spec.states === undefined
            ? undefined
            : list(spec.states, 'states', (value, path) => name(value, path));
    if (states?.length === 0) invalid('states', 'at least one state');
    states?.forEach((state, index) => {
        if (states.indexOf(state) !== index)
            invalid(`states[${index}]`, 'a unique state name');
    });

    const limitFields =
        spec.limits === undefined
            ? undefined
            : record(spec.limits, 'limits', ['entities', 'chain']);
    const limits: Limits = {
        ...(limitFields?.entities === undefined
            ? {}
            : { entities: tick(limitFields.entities, 'limits.entities', 1) }),
        ...(limitFields?.chain === undefined
            ? {}
            : { chain: tick(limitFields.chain, 'limits.chain', 1) }),
    };

    const statusNames = new Set<string>();
    const statuses = optionalList(
        spec.statuses,
        'statuses',
        (value, path): Status => {
            const fields = record(value, path, [
                'id',
                'duration',
                'tags',
                'speed',
                'friction',
                'size',
                'damage',
                'clears',
                'drops',
                'movement',
                'reverses',
                'emitter',
                'carries',
            ]);
            if (fields.reverses !== undefined && fields.reverses !== true)
                invalid(
                    `${path}.reverses`,
                    'true, or nothing',
                    fields.reverses,
                );
            const id = name(fields.id, `${path}.id`);
            if (statusNames.has(id))
                invalid(`${path}.id`, 'a unique status name');
            statusNames.add(id);
            const speed =
                fields.speed === undefined
                    ? 1
                    : number(fields.speed, `${path}.speed`);
            if (speed < 0 || speed > 10)
                invalid(`${path}.speed`, 'a multiplier from 0 to 10');
            const friction =
                fields.friction === undefined
                    ? undefined
                    : number(fields.friction, `${path}.friction`, true);
            if (friction !== undefined && (friction < 0.01 || friction > 100))
                invalid(`${path}.friction`, 'a multiplier from 0.01 to 100');
            const size =
                fields.size === undefined
                    ? undefined
                    : number(fields.size, `${path}.size`, true);
            if (size !== undefined && (size < 0.1 || size > 10))
                invalid(`${path}.size`, 'a multiplier from 0.1 to 10');
            const damage =
                fields.damage === undefined
                    ? undefined
                    : record(fields.damage, `${path}.damage`, [
                          'amount',
                          'every',
                      ]);
            return {
                id,
                ...(fields.reverses === true && { reverses: true as const }),
                ...(fields.duration === undefined
                    ? {}
                    : {
                          duration: tick(
                              fields.duration,
                              `${path}.duration`,
                              1,
                          ),
                      }),
                tags: optionalList(fields.tags, `${path}.tags`, ownName),
                speed,
                ...(friction !== undefined && { friction }),
                ...(size !== undefined && { size }),
                ...(damage && {
                    damage: {
                        amount: number(
                            damage.amount,
                            `${path}.damage.amount`,
                            true,
                        ),
                        every: tick(damage.every, `${path}.damage.every`, 1),
                    },
                }),
                clears: optionalList(fields.clears, `${path}.clears`, name),
                drops: optionalList(fields.drops, `${path}.drops`, readDrop),
                ...(fields.movement === undefined
                    ? {}
                    : {
                          movement: list(
                              fields.movement,
                              `${path}.movement`,
                              readMovement,
                          ),
                      }),
                ...(fields.emitter === undefined
                    ? {}
                    : {
                          emitter: readEmitter(
                              fields.emitter,
                              `${path}.emitter`,
                          ),
                      }),
                ...(fields.carries === undefined
                    ? {}
                    : {
                          carries: list(
                              fields.carries,
                              `${path}.carries`,
                              readCarry,
                          ),
                      }),
            };
        },
    );

    function readBox(value: unknown, path: string, radius: number): Box {
        const fields = record(value, path, ['width', 'height']);
        const side = (name: 'width' | 'height', most: number) => {
            const long = number(fields[name], `${path}.${name}`, true);
            if (long < 2 * radius || long >= most)
                invalid(
                    `${path}.${name}`,
                    `from ${
                        2 * radius
                    }, twice the radius that rounds its corners, to less than the arena's ${most}`,
                    long,
                );
            return long;
        };
        return { width: side('width', width), height: side('height', height) };
    }

    const declared = new Map<string, EntityKind>();
    const kinds = list(spec.kinds, 'kinds', (value, path): EntityKind => {
        const fields = record(value, path, [
            'id',
            'radius',
            'box',
            'tags',
            'movement',
            'lifetime',
            'health',
            'emitter',
            'drops',
            'carries',
            'friction',
            'edge',
            'gravity',
            'turns',
        ]);
        const id = ownName(fields.id, `${path}.id`);
        if (declared.has(id)) invalid(`${path}.id`, 'a unique kind name');
        if (fields.friction !== undefined && fields.edge === undefined)
            invalid(`${path}.edge`, 'an edge, because friction needs one');
        const radius = number(fields.radius, `${path}.radius`, true);
        if (radius * 2 >= Math.min(width, height))
            invalid(
                `${path}.radius`,
                `less than ${
                    Math.min(width, height) / 2
                }, half the arena's shorter side (to act across a wider area, use a proximity range)`,
                radius,
            );
        const box =
            fields.box === undefined
                ? {}
                : { box: readBox(fields.box, `${path}.box`, radius) };
        const movement = optionalList(
            fields.movement,
            `${path}.movement`,
            readMovement,
        );
        const lifetime =
            fields.lifetime === undefined
                ? {}
                : { lifetime: tick(fields.lifetime, `${path}.lifetime`, 1) };
        const health =
            fields.health === undefined
                ? {}
                : { health: number(fields.health, `${path}.health`, true) };
        const tags = optionalList(fields.tags, `${path}.tags`, ownName);
        let kind: EntityKind = {
            id,
            radius,
            ...box,
            tags,
            movement,
            ...lifetime,
            ...health,
        };
        if (fields.friction !== undefined)
            kind = {
                ...kind,
                friction: number(fields.friction, `${path}.friction`, true),
            };
        if (fields.edge !== undefined)
            kind = {
                ...kind,
                edge: choice(fields.edge, `${path}.edge`, ['bounce'] as const),
            };
        if (fields.gravity !== undefined)
            kind = {
                ...kind,
                gravity: readGravity(fields.gravity, `${path}.gravity`),
            };
        if (fields.turns !== undefined)
            kind = {
                ...kind,
                turns: readFacing(fields.turns, `${path}.turns`),
            };
        if (fields.emitter !== undefined)
            kind = {
                ...kind,
                emitter: readEmitter(fields.emitter, `${path}.emitter`),
            };
        if (fields.drops !== undefined)
            kind = {
                ...kind,
                drops: list(fields.drops, `${path}.drops`, readDrop),
            };
        if (fields.carries !== undefined)
            kind = {
                ...kind,
                carries: list(fields.carries, `${path}.carries`, readCarry),
            };
        declared.set(id, kind);
        return kind;
    });

    function knownKind(value: unknown, path: string): string {
        const id = name(value, path);
        if (!declared.has(id))
            invalid(path, oneOf('a declared kind', declared.keys()), id);
        return id;
    }

    const grantedTags = new Set(statuses.flatMap(({ tags }) => tags ?? []));
    function checkTags(tags: readonly string[] | undefined, path: string) {
        tags?.forEach((tag, index) => {
            if (declared.has(tag))
                invalid(`${path}[${index}]`, 'a tag that is not a kind name');
        });
    }

    /** The kinds a selector can match, now or while they have some status. */
    function selected(value: unknown, path: string): readonly EntityKind[] {
        const id = name(value, path);
        const kind = declared.get(id);
        if (kind) return [kind];
        const matches =
            grantedTags.has(id) || id === LAUNCHED
                ? kinds
                : kinds.filter(({ tags }) => tags?.includes(id));
        if (matches.length === 0) {
            const tags = kinds.flatMap(({ tags }) => tags ?? []);
            const names = new Set([
                ...declared.keys(),
                ...tags,
                ...grantedTags,
            ]);
            invalid(path, oneOf('a declared kind or tag', names), id);
        }
        return matches;
    }

    function knownSelector(value: unknown, path: string): Selector {
        selected(value, path);
        return name(value, path);
    }

    function knownStatus(value: unknown, path: string): string {
        const id = name(value, path);
        if (!statusNames.has(id))
            invalid(path, oneOf('a declared status', statusNames), id);
        return id;
    }

    function checkDrop(drop: Drop, path: string) {
        if ('kind' in drop) knownKind(drop.kind, `${path}.kind`);
        else {
            knownCounter(drop.counter, `${path}.counter`);
            if (drop.times !== undefined)
                knownCounter(drop.times, `${path}.times`);
        }
    }

    statuses.forEach((status, index) => {
        const path = `statuses[${index}]`;
        checkTags(status.tags, `${path}.tags`);
        status.clears?.forEach((id, clearIndex) =>
            knownStatus(id, `${path}.clears[${clearIndex}]`),
        );
        status.drops?.forEach((drop, dropIndex) =>
            checkDrop(drop, `${path}.drops[${dropIndex}]`),
        );
    });

    function knownCounter(value: unknown, path: string): string {
        const id = name(value, path);
        if (!Object.hasOwn(counters, id))
            invalid(
                path,
                oneOf('a declared counter', Object.keys(counters)),
                id,
            );
        return id;
    }

    function knownState(value: unknown, path: string): string {
        const id = name(value, path);
        if (!states?.includes(id))
            invalid(path, oneOf('a declared state', states ?? []), id);
        return id;
    }

    const paths = optionalList(spec.paths, 'paths', (value, path): Path => {
        const { id, points } = record(value, path, ['id', 'points']);
        const corners = list(points, `${path}.points`, (item, itemPath) => {
            const corner = point(item, itemPath);
            if (
                Math.max(Math.abs(corner.x), Math.abs(corner.y)) >
                Number.MAX_SAFE_INTEGER
            )
                invalid(itemPath, 'a point within the safe integer range');
            return corner;
        });
        if (corners.length === 0)
            invalid(`${path}.points`, 'at least one point');
        return { id: name(id, `${path}.id`), points: corners };
    });
    const routes = new Set<string>();
    paths.forEach(({ id }, index) => {
        if (routes.has(id)) invalid(`paths[${index}].id`, 'a unique ID', id);
        routes.add(id);
    });

    const carried = new Set(
        [...kinds, ...statuses].flatMap(
            ({ carries }) => carries?.map(({ kind }) => kind) ?? [],
        ),
    );
    /** A kind that carried itself, even through others, would never finish being born. */
    const loopFree = new Set<string>();
    function checkCarries(id: string, path: string, owners: readonly string[]) {
        if (owners.includes(id))
            invalid(path, 'a kind that does not carry itself');
        if (loopFree.has(id)) return;
        for (const { kind } of declared.get(id)?.carries ?? [])
            checkCarries(kind, path, [...owners, id]);
        loopFree.add(id);
    }

    if (loops !== undefined) knownSelector(loops, 'arena.loops');

    /** Checks the names in abilities, whether a kind has them or a status grants them. */
    function checkTargets(
        { movement, emitter }: Pick<EntityKind, 'movement' | 'emitter'>,
        path: string,
    ) {
        movement?.forEach((rule, index) => {
            if (loops !== undefined && 'route' in rule && rule.route)
                invalid(
                    `${path}.movement[${index}].route`,
                    'no route in an arena that loops',
                );
            if (rule.type === 'march') {
                const at = `${path}.movement[${index}]`;
                if (loops !== undefined)
                    invalid(at, 'no march in an arena that loops', rule.type);
                if (rule.together !== undefined)
                    knownSelector(rule.together, `${at}.together`);
                if (rule.turns !== undefined)
                    knownSelector(rule.turns, `${at}.turns`);
            }
            if (rule.type === 'prowl') {
                const at = `${path}.movement[${index}]`;
                if (loops !== undefined)
                    invalid(at, 'no prowl in an arena that loops', rule.type);
                knownSelector(rule.walls, `${at}.walls`);
                if (rule.target !== undefined)
                    knownSelector(rule.target, `${at}.target`);
                if (rule.mirror !== undefined)
                    knownSelector(rule.mirror, `${at}.mirror`);
                if (rule.apart !== undefined)
                    knownSelector(rule.apart, `${at}.apart`);
            }
            if (loops !== undefined && rule.type === 'path')
                invalid(
                    `${path}.movement[${index}].type`,
                    'no path in an arena that loops',
                );
            if (rule.type === 'path' && !routes.has(rule.path))
                invalid(
                    `${path}.movement[${index}].path`,
                    oneOf('a declared path', routes),
                    rule.path,
                );
            if (rule.type === 'seek' || rule.type === 'flee')
                knownSelector(rule.target, `${path}.movement[${index}].target`);
        });
        if (!emitter) return;
        knownKind(emitter.kind, `${path}.emitter.kind`);
        if (emitter.near)
            knownSelector(emitter.near.target, `${path}.emitter.near.target`);
        if (emitter.aim)
            knownSelector(emitter.aim.target, `${path}.emitter.aim.target`);
    }

    statuses.forEach((status, index) => {
        checkTargets(status, `statuses[${index}]`);
        status.carries?.forEach(({ kind }, carryIndex) =>
            knownKind(kind, `statuses[${index}].carries[${carryIndex}].kind`),
        );
    });

    kinds.forEach((kind, index) => {
        kind.carries?.forEach((carry, carryIndex) => {
            const path = `kinds[${index}].carries[${carryIndex}].kind`;
            knownKind(carry.kind, path);
            checkCarries(carry.kind, path, [kind.id]);
        });
        checkTags(kind.tags, `kinds[${index}].tags`);
        checkTargets(kind, `kinds[${index}]`);
        kind.drops?.forEach((drop, dropIndex) => {
            const path = `kinds[${index}].drops[${dropIndex}]`;
            checkDrop(drop, path);
            if (drop.on === 'defeat' && kind.health === undefined)
                invalid(
                    `${path}.on`,
                    `a cause other than defeat, unless ${kind.id} gets \`health\``,
                );
            if (drop.on === 'expire' && kind.lifetime === undefined)
                invalid(
                    `${path}.on`,
                    `a cause other than expire, unless ${kind.id} gets a \`lifetime\``,
                );
        });
    });

    const spawns = list(spec.spawns, 'spawns', (value, path): Spawn => {
        const fields = record(value, path, [
            'kind',
            'tick',
            'at',
            'velocity',
            'state',
            'health',
        ]);
        const kind = name(fields.kind, `${path}.kind`);
        const {
            radius,
            box,
            health: full,
        } = declared.get(knownKind(kind, `${path}.kind`)) ??
        invalid(`${path}.kind`, 'a declared kind');
        const { x, y } = point(fields.at, `${path}.at`);
        const left = box ? box.width / 2 : radius;
        const top = box ? box.height / 2 : radius;
        if (
            x < (loops === undefined ? left : 0) ||
            x > (loops === undefined ? width - left : width) ||
            y < (arena.loopsY ? 0 : top) ||
            y > (arena.loopsY ? height : height - top)
        ) {
            invalid(
                `${path}.at`,
                `a whole ${
                    box ? 'box' : 'circle'
                } inside the arena (x from ${left} to ${
                    width - left
                }, y from ${top} to ${height - top})`,
            );
        }
        const health =
            fields.health === undefined
                ? undefined
                : number(fields.health, `${path}.health`, true);
        if (health !== undefined && health > (full ?? 0))
            invalid(`${path}.health`, "at most the kind's own health");
        return {
            kind,
            tick: tick(fields.tick, `${path}.tick`, 0),
            at: { x, y },
            ...(fields.velocity === undefined
                ? {}
                : { velocity: point(fields.velocity, `${path}.velocity`) }),
            ...(fields.state === undefined
                ? {}
                : { state: knownState(fields.state, `${path}.state`) }),
            ...(health === undefined ? {} : { health }),
        };
    });

    function readCounterEffect(value: unknown, path: string): ContactEffect {
        const sets = record(value, path).type === 'set';
        const { counter, amount, times, to } = record(value, path, [
            'type',
            'counter',
            ...(sets ? ['to'] : ['amount', 'times']),
            'chance',
        ]);
        const id = knownCounter(counter, `${path}.counter`);
        if (sets)
            return { type: 'set', counter: id, to: number(to, `${path}.to`) };
        return {
            type: 'add',
            counter: id,
            amount: number(amount, `${path}.amount`),
            ...(times === undefined
                ? {}
                : { times: knownCounter(times, `${path}.times`) }),
        };
    }

    /** Kinds that something turns into, so they can have an owner too. */
    const becomes = new Set<string>();
    /** Kinds that can join something, which then owns them. */
    const joins = new Set<string>();
    /** Leave out `second` for a timer, or a command without a `with`, whose effects act on one entity or none. A command is `aimed`, so it can launch. */
    function effectsFor(first?: string, second?: string, aimed = false) {
        const read = readEffectFor(first, second, aimed);
        return (value: unknown, path: string): ContactEffect => {
            const { chance } = record(value, path);
            return {
                ...read(value, path),
                ...readChance(chance, `${path}.chance`),
            };
        };
    }

    function readEffectFor(first?: string, second?: string, aimed = false) {
        return (value: unknown, path: string): ContactEffect => {
            const { type } = record(value, path);
            if (type === 'add' || type === 'set')
                return readCounterEffect(value, path);
            const types = [
                'add',
                'set',
                'remove',
                'damage',
                'heal',
                ...(second === undefined ? [] : ['bounce']),
                ...(second === undefined && !aimed ? [] : ['launch']),
                'apply',
                'clear',
                'spawn',
                'become',
                ...(second === undefined ? [] : ['join', 'swap', 'push']),
            ];
            if (first === undefined)
                return invalid(
                    `${path}.type`,
                    types.some((allowed) => allowed === type)
                        ? 'add or set, or a `target` kind or tag on the timer for this effect to act on'
                        : 'add or set',
                    type,
                );
            choice(type, `${path}.type`, types);
            if (type === 'swap') {
                record(value, path, ['type', 'chance']);
                return { type };
            }
            const keys = ['type', 'side'];
            if (type === 'damage' || type === 'heal') keys.push('amount');
            if (type === 'bounce') keys.push('axis', 'share', 'keep');
            if (type === 'launch') keys.push('speed', 'adds', 'around');
            // An order aims a launch, so it has no way of its own.
            if (type === 'launch' && !aimed) keys.push('way');
            if (type === 'apply' || type === 'clear') keys.push('status');
            if (type === 'spawn' || type === 'become') keys.push('kind');
            if (type === 'spawn' && (second !== undefined || aimed))
                keys.push('speed');
            if (type === 'push') keys.push('share', 'distance', 'way');
            const fields = record(value, path, [...keys, 'chance']);
            if (second === undefined && fields.side !== 'first')
                invalid(`${path}.side`, 'first, the `target`', fields.side);
            const side = choice(fields.side, `${path}.side`, [
                'first',
                'second',
            ] as const);
            const wanted = side === 'first' ? first : second ?? first;
            switch (type) {
                case 'remove':
                    return { type, side };
                case 'damage':
                case 'heal':
                    if (
                        selected(wanted, `${path}.side`).every(
                            ({ health }) => health === undefined,
                        )
                    )
                        invalid(
                            `${path}.side`,
                            `a kind with \`health\`, which ${wanted} doesn't have`,
                        );
                    return {
                        type,
                        side,
                        amount: number(fields.amount, `${path}.amount`, true),
                    };
                case 'bounce':
                    return readBounce(fields, side, path);
                case 'launch':
                    return readLaunch(fields, side, path);
                case 'apply':
                case 'clear':
                    return {
                        type,
                        side,
                        status: knownStatus(fields.status, `${path}.status`),
                    };
                case 'spawn':
                    return {
                        type,
                        side,
                        kind: knownKind(fields.kind, `${path}.kind`),
                        ...(fields.speed !== undefined && {
                            speed: number(fields.speed, `${path}.speed`, true),
                        }),
                    };
                case 'become': {
                    const kind = knownKind(fields.kind, `${path}.kind`);
                    becomes.add(kind);
                    return { type, side, kind };
                }
                case 'join':
                    for (const { id } of selected(wanted, `${path}.side`))
                        joins.add(id);
                    return { type, side };
                case 'push':
                    return readPush(fields, side, path);
                default:
                    return invalid(
                        `${path}.type`,
                        'add, remove, damage, heal, bounce, launch, apply, clear, spawn, become, join, swap or push',
                    );
            }
        };
    }

    const contacts = list(spec.contacts, 'contacts', (value, path): Contact => {
        const fields = record(value, path, [
            'first',
            'second',
            'state',
            'speed',
            'when',
            'effects',
        ]);
        const first = knownSelector(fields.first, `${path}.first`);
        const second = knownSelector(fields.second, `${path}.second`);
        return {
            first,
            second,
            ...(fields.state === undefined
                ? {}
                : { state: knownState(fields.state, `${path}.state`) }),
            ...(fields.speed !== undefined && {
                speed: readContactSpeed(fields.speed, `${path}.speed`),
            }),
            ...(fields.when !== undefined && {
                when: readWhen(fields.when, `${path}.when`),
            }),
            effects: list(
                fields.effects,
                `${path}.effects`,
                effectsFor(first, second),
            ),
        };
    });

    const proximity = optionalList(
        spec.proximity,
        'proximity',
        (value, path): Proximity => {
            if ('state' in record(value, path))
                invalid(
                    `${path}.state`,
                    'no `state`, because proximity runs in every state',
                );
            const fields = record(value, path, [
                'first',
                'second',
                'range',
                'enter',
                'leave',
            ]);
            const first = knownSelector(fields.first, `${path}.first`);
            const second = knownSelector(fields.second, `${path}.second`);
            const read = effectsFor(first, second);
            return {
                first,
                second,
                range: number(fields.range, `${path}.range`, true),
                enter: optionalList(fields.enter, `${path}.enter`, read),
                leave: optionalList(fields.leave, `${path}.leave`, read),
            };
        },
    );

    const commandNames = new Set<string>();
    const commands = optionalList(
        spec.commands,
        'commands',
        (value, path): Command => {
            const fields = record(value, path, [
                'id',
                'target',
                'with',
                'state',
                'cost',
                'effects',
            ]);
            const id = name(fields.id, `${path}.id`);
            if (commandNames.has(id))
                invalid(`${path}.id`, 'a unique command name');
            commandNames.add(id);
            const target = knownSelector(fields.target, `${path}.target`);
            const other =
                fields.with === undefined
                    ? undefined
                    : knownSelector(fields.with, `${path}.with`);
            const cost =
                fields.cost === undefined
                    ? undefined
                    : record(fields.cost, `${path}.cost`, [
                          'counter',
                          'amount',
                      ]);
            const effects = list(
                fields.effects,
                `${path}.effects`,
                effectsFor(target, other, true),
            );
            return {
                id,
                target,
                ...(other !== undefined && { with: other }),
                ...(fields.state === undefined
                    ? {}
                    : { state: knownState(fields.state, `${path}.state`) }),
                ...(cost && {
                    cost: {
                        counter: knownCounter(
                            cost.counter,
                            `${path}.cost.counter`,
                        ),
                        amount: number(
                            cost.amount,
                            `${path}.cost.amount`,
                            true,
                        ),
                    },
                }),
                effects,
            };
        },
    );

    const timers = optionalList(spec.timers, 'timers', (value, path): Timer => {
        const fields = record(value, path, [
            'at',
            'every',
            'state',
            'target',
            'effects',
        ]);
        const target =
            fields.target === undefined
                ? undefined
                : knownSelector(fields.target, `${path}.target`);
        return {
            at: tick(fields.at, `${path}.at`, 1),
            ...(fields.every === undefined
                ? {}
                : { every: tick(fields.every, `${path}.every`, 1) }),
            ...(fields.state === undefined
                ? {}
                : { state: knownState(fields.state, `${path}.state`) }),
            ...(target === undefined ? {} : { target }),
            effects: list(
                fields.effects,
                `${path}.effects`,
                effectsFor(target),
            ),
        };
    });

    // Every `become` has been read by now.
    kinds.forEach(({ id, movement }, index) => {
        movement?.forEach((rule, ruleIndex) => {
            const linked =
                rule.type === 'follow' ||
                rule.type === 'orbit' ||
                rule.type === 'mount' ||
                ('around' in rule && rule.around !== undefined);
            const owned =
                carried.has(id) ||
                joins.has(id) ||
                (carried.size + joins.size > 0 && becomes.has(id));
            if (linked && !owned)
                invalid(
                    `kinds[${index}].movement[${ruleIndex}]`,
                    'a rule without an owner, because nothing carries this kind or turns into it, and it never joins',
                );
        });
    });

    function readCondition(
        value: unknown,
        path: string,
        allowState: boolean,
    ): Outcome['when'] {
        const { type } = record(value, path);
        if (type === 'tick') {
            const { atLeast } = record(value, path, ['type', 'atLeast']);
            return { type, atLeast: tick(atLeast, `${path}.atLeast`, 1) };
        }
        if (type === 'counter') {
            const {
                counter,
                comparison,
                value: limit,
            } = record(value, path, ['type', 'counter', 'comparison', 'value']);
            return {
                type,
                counter: knownCounter(counter, `${path}.counter`),
                comparison: choice(comparison, `${path}.comparison`, [
                    'at-least',
                    'at-most',
                ]),
                value: number(limit, `${path}.value`),
            };
        }
        if (type === 'count') {
            const fields = record(value, path, [
                'type',
                'of',
                'comparison',
                'value',
            ]);
            return {
                type,
                of: knownSelector(fields.of, `${path}.of`),
                comparison: choice(fields.comparison, `${path}.comparison`, [
                    'at-least',
                    'at-most',
                ]),
                value: tick(fields.value, `${path}.value`, 0),
            };
        }
        if (type === 'state' && allowState) {
            const { state } = record(value, path, ['type', 'state']);
            return { type, state: knownState(state, `${path}.state`) };
        }
        return invalid(
            `${path}.type`,
            allowState
                ? 'tick, counter, count or state'
                : 'tick, counter or count',
            type,
        );
    }

    /** A condition that can't ask for a state. */
    function readWhen(value: unknown, path: string): Condition {
        const when = readCondition(value, path, false);
        return when.type === 'state' ? invalid(path, 'a condition') : when;
    }

    const transitions = optionalList(
        spec.transitions,
        'transitions',
        (value, path): Transition => {
            const fields = record(value, path, ['from', 'to', 'when']);
            const when = readWhen(fields.when, `${path}.when`);
            return {
                ...(fields.from === undefined
                    ? {}
                    : { from: knownState(fields.from, `${path}.from`) }),
                to: knownState(fields.to, `${path}.to`),
                when,
            };
        },
    );

    const outcomes = list(spec.outcomes, 'outcomes', (value, path): Outcome => {
        const fields = record(value, path, ['result', 'when']);
        return {
            result: choice(fields.result, `${path}.result`, [
                'won',
                'lost',
            ] as const),
            when: readCondition(fields.when, `${path}.when`, true),
        };
    });

    return {
        version: 1,
        ...seed,
        arena: {
            width,
            height,
            ...(loops !== undefined && { loops }),
            ...(arena.loopsY === true && { loopsY: true as const }),
        },
        counters,
        ...(states ? { states } : {}),
        limits,
        statuses,
        paths,
        kinds,
        spawns,
        contacts,
        proximity,
        commands,
        timers,
        transitions,
        outcomes,
    };
}
