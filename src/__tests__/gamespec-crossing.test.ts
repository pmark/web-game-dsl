import { createCrossing } from '../gamespec/crossing';
import { atOnce } from '../gamespec/levelMaker';
import type { GameSpec } from '../gamespec/spec';

const arena = { width: 12, height: 12 };
const crossing = createCrossing({
    arena,
    runner: { radius: 0.5, speed: 0.3 },
    loop: 40,
    ticks: 60,
    hot: 'hot',
    solid: 'solid',
    rooms: [0.2, 0.6],
});
const goals = { start: { x: 6, y: 10 }, end: { x: 6, y: 2, within: 1 } };
/** A bar across the whole arena that is there for `on` of every 40 ticks. */
const rules = (on: number, walls: GameSpec['spawns'] = []): GameSpec => ({
    version: 1,
    arena,
    counters: {},
    kinds: [
        {
            id: 'bar',
            radius: 0.2,
            box: { width: 11.9, height: 0.4 },
            lifetime: on,
            tags: ['hot'],
        },
        { id: 'coil', radius: 0.1, emitter: { kind: 'bar', cooldown: 40 } },
        {
            id: 'wall',
            radius: 0.2,
            box: { width: 11.9, height: 0.4 },
            tags: ['solid'],
        },
    ],
    spawns: [
        { kind: 'coil', tick: 0, at: { x: 6, y: 6 } },
        { kind: 'bar', tick: 0, at: { x: 6, y: 6 } },
        ...walls,
    ],
    contacts: [],
    outcomes: [{ result: 'won', when: { type: 'tick', atLeast: 9999 } }],
});
const easeOf = (spec: GameSpec, to = goals) => {
    const fields = atOnce(crossing.watch(spec));
    if (!fields) throw new Error('It should repeat');
    return atOnce(crossing.ease(fields, to));
};

test('the longer the way is shut, the harder it is, and never open is 0', () => {
    const [short, long] = [easeOf(rules(8)), easeOf(rules(24))];
    expect(short).toBeGreaterThan(long);
    expect(long).toBeGreaterThan(0);
    expect(easeOf(rules(39))).toBe(0);
});

test('a wall across cannot be passed, and neither can one be left in time', () => {
    const wall = { kind: 'wall', tick: 0, at: { x: 6, y: 4 } };
    expect(easeOf(rules(8, [wall]))).toBe(0);
    const far = {
        ...goals,
        stops: [
            { x: 1, y: 10, within: 0.8 },
            { x: 11, y: 10, within: 0.8 },
        ],
    };
    expect(easeOf(rules(8), far)).toBe(0);
});

test('its plan starts at the start, makes every stop and is never in danger', () => {
    const fields = atOnce(crossing.watch(rules(20))) ?? [];
    const stop = { x: 9, y: 9, within: 0.8 };
    const dash = atOnce(crossing.plan(fields, { ...goals, stops: [stop] }));
    if (!dash) throw new Error('There is a way');
    const { way, leaves } = dash;
    const near = (x: number, y: number, much: number) =>
        way.some((at) => Math.hypot(at.x - x, at.y - y) <= much + 0.3);
    expect(near(stop.x, stop.y, 0.8) && near(6, 2, 1)).toBe(true);
    expect(way.length).toBeLessThanOrEqual(61);
    way.forEach(({ y }, i) => {
        const lit = (leaves + i) % 40 < 19;
        if (lit) expect(Math.abs(y - 6)).toBeGreaterThan(0.7);
    });
});

test('gives nothing for rules that do not come round again', () => {
    const spec = rules(8);
    const once = {
        ...spec,
        kinds: spec.kinds.map((kind) =>
            kind.id === 'coil'
                ? { ...kind, emitter: { kind: 'bar', cooldown: 31 } }
                : kind,
        ),
    };
    expect(atOnce(crossing.watch(once))).toBeUndefined();
});
