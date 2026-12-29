/** Things that come at a flyer from far away, in a flat game that `flight` shows from behind. No drawing. */
import type { FlightOptions } from './flight.js';
import type { EntityKind, Point, Spawn } from './spec.js';

/**
 * What comes at the player of a game that is seen from behind, as in a rail shooter. The arena is the window that
 * the flyer moves in. Each thing waits at its place there while it is still far away, can be touched only
 * for the moment when it arrives, and then goes past the camera. `createRail` makes the three kinds that this takes.
 *
 * @ideas rail shooter; fly through hoops seen from behind; space shooter with crosshairs; tunnel run; asteroid field; collect stars in the sky; things that come at you from far away
 * @example { things: { hoop: { radius: 2.5 }, rock: { radius: 2, tags: ['danger'] } }, ahead: 170 }
 */
export type RailPlan = Readonly<{
    /** Everything that comes, by the name of its kind. Tags, health and drops only count while it can be touched. */
    things: Readonly<
        Record<string, Omit<EntityKind, 'id' | 'lifetime' | 'movement'>>
    >;
    /** Ticks that it is seen before it arrives. Defaults to 170. */
    ahead?: number;
    /** Ticks that it can be touched for. Defaults to 6. More is easier, and less exact. */
    near?: number;
    /** Ticks until it is gone, after it went past. Defaults to 50. */
    past?: number;
}>;

/**
 * What `createRail` makes.
 *
 * @plain
 */
export type Rail = Readonly<{
    /** For the spec's `kinds`. */
    kinds: readonly EntityKind[];
    /** For the flight's `things`. */
    things: FlightOptions['things'];
    /** For the flight's `things` too: how a kind lies that a thing turns into when it is touched. */
    here: FlightOptions['things'][string];
    /** For the spec's `spawns`: this thing is at this place in the window at this tick, counted from the start of `state` if there is one. */
    put: (kind: string, tick: number, at: Point, state?: string) => Spawn;
}>;

/** Ticks that something can be touched before it is quite there. */
const EARLY = 2;

/**
 * Makes the kinds for a `RailPlan`. For a `rock` they are `rockFar`, `rock` and `rockPast`. Rules only have to name
 * `rock`, and a 3D game gives all three a model.
 */
export function createRail({
    things,
    ahead = 170,
    near = 6,
    past = 50,
}: RailPlan): Rail {
    for (const [name, ticks, least] of [
        ['ahead', ahead, EARLY + 1],
        ['near', near, 1],
        ['past', past, 1],
    ] as const)
        if (!Number.isInteger(ticks) || ticks < least)
            throw new TypeError(
                `Invalid rail: expected ${name} to be a whole number of at least ${least}`,
            );
    const names = Object.keys(things);
    /** How something lies in the world that is where it can be touched. */
    const here = { view: 'behind', ahead: EARLY } as const;
    const lies: FlightOptions['things'] = Object.fromEntries(
        names.flatMap((id) => [
            [`${id}Far`, { view: 'behind', ahead }] as const,
            [id, here] as const,
            [`${id}Past`, { view: 'behind', ahead: EARLY - near }] as const,
        ]),
    );
    const kinds: readonly EntityKind[] = names.flatMap((id): EntityKind[] => {
        const thing = things[id];
        // What isn't there yet, or not any more, has only its size.
        const { radius, box } = thing;
        const size = box ? { radius, box } : { radius };
        return [
            {
                id: `${id}Far`,
                ...size,
                lifetime: ahead - EARLY,
                drops: [{ on: 'expire', kind: id }],
            },
            {
                ...thing,
                id,
                lifetime: near,
                drops: [
                    ...(thing.drops ?? []),
                    { on: 'expire', kind: `${id}Past` },
                ],
            },
            { id: `${id}Past`, ...size, lifetime: past },
        ];
    });
    return {
        kinds: kinds,
        things: lies,
        here,
        put(kind: string, tick: number, at: Point, state?: string): Spawn {
            if (!names.includes(kind))
                throw new TypeError(
                    `Invalid rail: "${kind}" isn't one of its things`,
                );
            const start = Math.round(tick) - ahead;
            if (start < 0)
                throw new TypeError(
                    `Invalid rail: "${kind}" can't arrive at tick ${tick}, because it is seen ${ahead} ticks before`,
                );
            return {
                kind: `${kind}Far`,
                tick: start,
                at,
                ...(state === undefined ? {} : { state }),
            };
        },
    };
}
