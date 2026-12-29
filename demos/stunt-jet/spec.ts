/**
 * The rules, which are flat. The arena is a window that flies along, and the jet moves in it
 * in the two ways that the camera shows. Whatever comes waits at the window's edge, or
 * in the middle of it when it comes from ahead, until the jet is there.
 */
import type { FlightOptions, FlightView } from '../../src/gamespec/flight';
import { randomFrom } from '../../src/gamespec/random';
import type {
    Drop,
    EntityKind,
    GameSpec,
    Point,
    Spawn,
} from '../../src/gamespec/spec';
import { LAP, LOOP, SPEED, SWINGS, views } from './course';

export const WIDTH = 20;
export const HEIGHT = 28;
export const TICKS = 30;
/** Ticks that something is in sight before it gets to the window, or to the jet. */
const AHEAD = 130;
/** Ticks that something from ahead can be touched as it passes. */
const HERE = 4;
/** The flight ends after this many laps, however many hoops are still missing. */
const LAPS = 2;
export const LEVELS = 3;
/** Hoops to fly through in each level. A lap has 15 or 16. */
export const goalOf = (level: number) => 10 + 2 * level;

const VIEWS = ['behind', 'side', 'above'] as const;
const THINGS = ['hoop', 'star', 'balloon'] as const;
type Thing = (typeof THINGS)[number];
const named = (thing: Thing, view: FlightView, part = '') =>
    `${thing}${view[0].toUpperCase()}${view.slice(1)}${part}`;

/** How each thing comes by in the window. It stands still in the world, so it moves here. */
const PASSES: Readonly<Record<FlightView, Point | undefined>> = {
    behind: undefined,
    side: { x: -SPEED, y: 0 },
    above: { x: 0, y: SPEED },
};

/** As large as it is to touch. A hoop is seen from its edge, except from behind. */
function shapeOf(
    thing: Thing,
    view: FlightView,
): Pick<EntityKind, 'radius' | 'box'> {
    if (thing === 'star') return { radius: 1.1 };
    if (thing === 'balloon') return { radius: 1.3 };
    if (view === 'behind') return { radius: 2.1 };
    return {
        radius: 0.3,
        box:
            view === 'side'
                ? { width: 0.7, height: 4.2 }
                : { width: 4.2, height: 0.7 },
    };
}

const things: Record<string, { view: FlightView; ahead?: number }> = {};
const kinds: EntityKind[] = [];
for (const view of VIEWS)
    for (const thing of THINGS) {
        const id = named(thing, view);
        const velocity = PASSES[view];
        const shape = shapeOf(thing, view);
        const leaves = (kind: string): Drop[] => [
            { on: 'expire', kind, ...(velocity && { velocity }) },
        ];
        kinds.push({
            id: `${id}Far`,
            ...shape,
            lifetime: AHEAD,
            drops: leaves(id),
        });
        things[`${id}Far`] = { view, ahead: AHEAD };
        if (velocity) {
            kinds.push({ id, ...shape, tags: [thing], lifetime: 110 });
            things[id] = { view };
        } else {
            // One from ahead is only there for a moment. Then it is behind the jet.
            kinds.push(
                {
                    id,
                    ...shape,
                    tags: [thing],
                    lifetime: HERE,
                    drops: leaves(`${id}Gone`),
                },
                {
                    id: `${id}Gone`,
                    ...shape, // A balloon would hide the jet on its way past the camera.
                    lifetime: thing === 'balloon' ? 20 : 60,
                },
            );
            things[id] = { view, ahead: 0 };
            things[`${id}Gone`] = { view, ahead: -HERE };
        }
        if (thing !== 'hoop') continue;
        kinds.push({ id: `${id}Won`, ...shape, lifetime: 90 });
        things[`${id}Won`] = velocity ? { view } : { view, ahead: 0 };
    }

/** What the flight has to know about each kind. */
export const flightOf: FlightOptions['things'] = things;

const MIDDLE = { x: WIDTH / 2, y: HEIGHT / 2 };
/** Hoops come in three lanes each way. They are so far apart that no place catches two. */
const LANES = { x: 6.7, y: 7 };

/** Everything that comes in one level, at the same ticks in every lap. */
function spawnsOf(level: number): Spawn[] {
    const random = randomFrom(level, 'flight');
    const spawns: Spawn[] = [{ kind: 'jet', tick: 0, at: MIDDLE }];
    /** Puts one where the jet meets it at this tick, `off` to the side or up from the middle. */
    const put = (thing: Thing, view: FlightView, tick: number, off: Point) => {
        const { radius, box } = shapeOf(thing, view);
        const at = {
            behind: { x: MIDDLE.x + off.x, y: MIDDLE.y - off.y },
            side: {
                x: WIDTH - (box ? box.width / 2 : radius),
                y: MIDDLE.y - off.y,
            },
            above: { x: MIDDLE.x + off.x, y: box ? box.height / 2 : radius },
        }[view];
        const crosses = {
            behind: 0,
            side: (at.x - MIDDLE.x) / SPEED,
            above: (MIDDLE.y - at.y) / SPEED,
        }[view];
        const born = Math.round(tick - AHEAD - crosses);
        // The first ones would come before the jet is there.
        if (born >= 0)
            spawns.push({ kind: named(thing, view, 'Far'), tick: born, at });
    };
    for (let lap = 0; lap < LAPS; lap++) {
        const start = lap * LAP;
        /** The lane of the last hoop, across and up. The next one is always in another. */
        const lane = { x: 0, y: 0 };
        const change = (way: 'x' | 'y') => {
            const others = [-1, 0, 1].filter((one) => one !== lane[way]);
            lane[way] = others[random.next() < 0.5 ? 0 : 1];
            return lane[way] * LANES[way];
        };
        let last: Point = { x: 0, y: 0 };
        views.forEach(({ from, view }, i) => {
            const to = views[i + 1]?.from ?? LAP;
            const first = lap === 0 && i === 0 ? AHEAD + 5 : from + SWINGS + 45;
            let before: number | undefined;
            for (let tick = first; tick < to - 5; tick += 78) {
                // In the loop there are only stars.
                if (
                    view === 'side' &&
                    tick > LOOP.from - 20 &&
                    tick < LOOP.to + 30
                ) {
                    before = undefined;
                    continue;
                }
                const off: Point =
                    spawns.length === 1
                        ? { x: 0, y: 0 }
                        : {
                              x: change('x'),
                              // Lower and higher ones would leave the picture from behind.
                              y: change('y') * (view === 'behind' ? 0.75 : 1),
                          };
                put('hoop', view, start + tick, off);
                // Stars lead from one hoop to the next.
                if (before !== undefined)
                    for (const part of [0.3, 0.5, 0.7])
                        put(
                            'star',
                            view,
                            start + before + (tick - before) * part,
                            {
                                x: last.x + (off.x - last.x) * part,
                                y: last.y + (off.y - last.y) * part,
                            },
                        );
                // A balloon is off the way, for whoever wants one.
                if (random.next() < 0.6)
                    put('balloon', view, start + tick + 30, {
                        x: off.x > 0 ? -5 : 5,
                        y: off.y > 0 ? -6 : 6,
                    });
                before = tick;
                last = off;
            }
        });
        for (let tick = LOOP.from + 8; tick < LOOP.to - 4; tick += 11)
            put('star', 'side', start + tick, { x: 0, y: 0 });
    }
    return spawns.sort((a, b) => a.tick - b.tick);
}

export const specFor = (level: number): GameSpec => ({
    version: 1,
    seed: level,
    arena: { width: WIDTH, height: HEIGHT },
    counters: { hoops: 0, stars: 0, balloons: 0, goal: goalOf(level) },
    kinds: [
        ...kinds,
        // Last, so that nothing in a flat picture covers it.
        {
            id: 'jet',
            radius: 1.2,
            movement: [{ type: 'pointer', speed: 0.42 }],
        },
    ],
    spawns: spawnsOf(level),
    contacts: [
        ...VIEWS.map((view) => ({
            first: 'jet',
            second: named('hoop', view),
            effects: [
                { type: 'add', counter: 'hoops', amount: 1 } as const,
                {
                    type: 'become',
                    side: 'second',
                    kind: named('hoop', view, 'Won'),
                } as const,
            ],
        })),
        {
            first: 'jet',
            second: 'star',
            effects: [
                { type: 'add', counter: 'stars', amount: 1 },
                { type: 'remove', side: 'second' },
            ],
        },
        {
            first: 'jet',
            second: 'balloon',
            effects: [
                { type: 'add', counter: 'balloons', amount: 1 },
                { type: 'add', counter: 'stars', amount: 3 },
                { type: 'remove', side: 'second' },
            ],
        },
    ],
    outcomes: [
        {
            result: 'won',
            when: {
                type: 'counter',
                counter: 'hoops',
                comparison: 'at-least',
                value: goalOf(level),
            },
        },
        {
            result: 'lost',
            when: { type: 'tick', atLeast: Math.floor(LAPS * LAP) },
        },
    ],
});
