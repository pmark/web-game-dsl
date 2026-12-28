import { interpolate } from '../gamespec/interpolate';
import { createSimulation } from '../gamespec/simulation';
import type { GameSpec, Turns } from '../gamespec/spec';

type Mount = { ahead?: number; aside?: number };

const spec = (turns?: Turns, mount: Mount = { ahead: 2 }): GameSpec => ({
    version: 1,
    arena: { width: 40, height: 40 },
    counters: {},
    kinds: [
        {
            id: 'plow',
            radius: 1,
            movement: [{ type: 'pointer', speed: 0.5 }],
            carries: [{ kind: 'blade' }],
            ...(turns && { turns }),
        },
        {
            id: 'blade',
            radius: 0.5,
            movement: [{ type: 'mount', ...mount }],
        },
        { id: 'ball', radius: 1, edge: 'bounce', friction: 0.05 },
    ],
    spawns: [
        { kind: 'plow', tick: 0, at: { x: 20, y: 20 } },
        { kind: 'ball', tick: 0, at: { x: 26, y: 20 } },
    ],
    contacts: [
        {
            first: 'blade',
            second: 'ball',
            effects: [
                { type: 'push', side: 'second' },
                { type: 'bounce', side: 'second', keep: 0 },
            ],
        },
    ],
    outcomes: [],
});

const go = (x: number, y: number) => ({ way: { x, y } });

function start(from: GameSpec) {
    const sim = createSimulation(from);
    const find = (kind: string) => {
        const one = sim.snapshot().entities.find((e) => e.kind === kind);
        if (!one) throw new Error(`No ${kind}`);
        return one;
    };
    /** Where the blade is, as seen from the plow. */
    const blade = () => {
        const [plow, part] = [find('plow').at, find('blade').at];
        return { x: part.x - plow.x, y: part.y - plow.y };
    };
    const heading = () => ((find('plow').heading ?? 0) * 180) / Math.PI;
    return { sim, find, blade, heading };
}

test('a mount is in its place from the start, and turns with its owner at once', () => {
    const { sim, blade, find } = start(spec(undefined, { ahead: 2, aside: 1 }));
    expect(blade()).toEqual({ x: 2, y: 1 });
    sim.step(go(0, 1));
    expect(blade().x).toBeCloseTo(-1);
    expect(blade().y).toBeCloseTo(2);
    // Standing still, it keeps facing that way.
    sim.step(go(0, 0));
    expect(blade().y).toBeCloseTo(2);
    expect(find('plow').heading).toBeUndefined();
});

test('turns limits how far it turns in a tick, the short way round', () => {
    const { sim, blade, heading } = start(spec({ most: 30 }));
    sim.step(go(0, -1));
    expect(heading()).toBeCloseTo(-30);
    expect(blade().x).toBeCloseTo(2 * Math.cos(Math.PI / 6));
    expect(blade().y).toBeCloseTo(-1);
    for (let i = 0; i < 3; i++) sim.step(go(0, -1));
    expect(heading()).toBeCloseTo(-90);
    for (let i = 0; i < 4; i++) sim.step(go(-0.9, -0.05));
    expect(heading()).toBeCloseTo((Math.atan2(-0.05, -0.9) * 180) / Math.PI);
});

test('it backs up for a while, and then turns round', () => {
    const backs = { within: 45, ticks: 3 };
    const { sim, heading } = start(spec({ most: 60, backs }));
    const seen = Array.from({ length: 6 }, () => {
        sim.step(go(-1, 0));
        return Math.abs(Math.round(heading()));
    });
    expect(seen).toEqual([0, 0, 0, 60, 120, 180]);
    // Going forward again, it may back up again.
    sim.step(go(-1, 0));
    sim.step(go(1, 0));
    expect(Math.abs(Math.round(heading()))).toBe(180);
});

test('it lines its back up with the way it backs, and turns at once to a side', () => {
    const backs = { within: 45, ticks: 9 };
    const slant = start(spec({ most: 90, backs }));
    slant.sim.step(go(-0.9, 0.3));
    expect(slant.heading()).toBeCloseTo(
        (Math.atan2(-0.3, 0.9) * 180) / Math.PI,
    );
    const side = start(spec({ most: 90, backs }));
    side.sim.step(go(0, 1));
    expect(side.heading()).toBeCloseTo(90);
});

test('what it shoves takes on its speed and glides on', () => {
    const { sim, find } = start(spec());
    for (let i = 0; i < 12; i++) sim.step(go(1, 0));
    const met = find('ball').at.x;
    expect(met).toBeGreaterThan(26);
    sim.step(go(0, 0));
    expect(find('ball').at.x - met).toBeGreaterThan(0.3);
    for (let i = 0; i < 30; i++) sim.step(go(0, 0));
    const rest = find('ball').at.x;
    sim.step(go(0, 0));
    expect(find('ball').at.x).toBe(rest);
});

test('swinging round hits like a bat, though its owner hardly moves', () => {
    const swung = spec({ most: 45 }, { ahead: 4 });
    const { sim, find } = start({
        ...swung,
        spawns: [
            { kind: 'plow', tick: 0, at: { x: 20, y: 20 } },
            { kind: 'ball', tick: 0, at: { x: 22.5, y: 23 } },
        ],
    });
    sim.step(go(0, 0.02));
    const before = find('ball').at;
    sim.step(go(0, 0));
    const { x, y } = find('ball').at;
    expect(Math.hypot(x - before.x, y - before.y)).toBeGreaterThan(0.5);
});

test('drawing between ticks turns the short way', () => {
    const { sim } = start(spec({ most: 20 }));
    for (let i = 0; i < 9; i++) sim.step(go(-1, 0.05));
    const before = sim.snapshot();
    sim.step(go(-1, -0.3));
    const after = sim.snapshot();
    const [plow] = interpolate(before, after, 0.5);
    expect(Math.cos(plow.heading ?? 0)).toBeLessThan(-0.9);
});

test.each<[string, object, string]>([
    ['no turning at all', { turns: { most: 0 } }, 'turns.most'],
    ['more than half a turn', { turns: { most: 181 } }, 'turns.most'],
    [
        'backing up sideways',
        { turns: { most: 9, backs: { within: 91, ticks: 1 } } },
        'backs.within',
    ],
    [
        'backing up for no time',
        { turns: { most: 9, backs: { within: 9, ticks: 0 } } },
        'backs.ticks',
    ],
    [
        'a mount far away',
        { movement: [{ type: 'mount', ahead: 1e7 }] },
        'ahead',
    ],
    [
        'a mount without an owner',
        { movement: [{ type: 'mount' }] },
        'without an owner',
    ],
])('refuses %s', (_, change, says) => {
    const { kinds, ...rest } = spec();
    const [plow, ...others] = kinds;
    expect(() =>
        createSimulation({
            ...rest,
            kinds: [{ ...plow, ...change }, ...others],
        } as GameSpec),
    ).toThrow(says);
});

/** A plow with a blade on it, and whatever else a test needs. */
const world = (change: Partial<GameSpec>): GameSpec => ({
    ...spec(),
    contacts: [],
    ...change,
});

test('a mount moves along when its owner is pushed, and comes back facing right', () => {
    const { kinds } = spec({ most: 180 });
    const [plow, blade, ball] = kinds;
    const {
        sim,
        find,
        blade: place,
    } = start(
        world({
            kinds: [
                { ...plow, carries: [{ kind: 'blade', return: 1 }] },
                blade,
                ball,
                { id: 'wall', radius: 2 },
                { id: 'snip', radius: 0.3, lifetime: 2 },
            ],
            spawns: [
                { kind: 'plow', tick: 0, at: { x: 20, y: 20 } },
                { kind: 'wall', tick: 2, at: { x: 20, y: 18 } },
                { kind: 'snip', tick: 5, at: { x: 20, y: 23.5 } },
            ],
            contacts: [
                {
                    first: 'wall',
                    second: 'plow',
                    effects: [{ type: 'push', side: 'second' }],
                },
                {
                    first: 'snip',
                    second: 'blade',
                    effects: [{ type: 'remove', side: 'second' }],
                },
            ],
        }),
    );
    sim.step(go(0, 0.02));
    const from = find('plow').at.y;
    sim.step(go(0, 0));
    expect(find('plow').at.y).toBeGreaterThan(from + 0.5);
    expect(place().x).toBeCloseTo(0);
    expect(place().y).toBeCloseTo(2);
    const first = find('blade').id;
    for (let i = 0; i < 5; i++) {
        sim.step(go(0, 0));
        const back = sim.snapshot().entities.find((e) => e.kind === 'blade');
        if (back && back.id !== first) expect(place().y).toBeCloseTo(2);
    }
    expect(find('blade').id).not.toBe(first);
});

test('a mount on a mount turns with the one that leads them', () => {
    const [plow, blade, ball] = spec({
        most: 30,
        backs: { within: 45, ticks: 5 },
    }).kinds;
    const { sim, find } = start(
        world({
            kinds: [
                plow,
                { ...blade, carries: [{ kind: 'tip' }] },
                {
                    id: 'tip',
                    radius: 0.2,
                    movement: [{ type: 'mount', ahead: 1 }],
                },
                ball,
            ],
        }),
    );
    const ahead = () => find('tip').at.x - find('blade').at.x;
    expect(ahead()).toBeCloseTo(1);
    sim.step(go(-1, 0));
    expect(ahead()).toBeCloseTo(1);
    sim.step(go(0, 1));
    expect(ahead()).toBeCloseTo(Math.cos(Math.PI / 6));
});

test('in a world that goes round, a mount hits nothing on the far side', () => {
    const [plow, blade] = spec().kinds;
    const sim = createSimulation(
        world({
            arena: { width: 40, height: 40, loops: 'me' },
            counters: { hits: 0 },
            kinds: [
                { id: 'me', radius: 1 },
                {
                    ...plow,
                    movement: [{ type: 'pointer', speed: 0.5 }],
                },
                blade,
            ],
            spawns: [
                { kind: 'me', tick: 0, at: { x: 20, y: 20 } },
                { kind: 'plow', tick: 0, at: { x: 37, y: 20 } },
            ],
            contacts: [
                {
                    first: 'blade',
                    second: 'me',
                    effects: [{ type: 'add', counter: 'hits', amount: 1 }],
                },
            ],
        }),
    );
    const seen = new Set<string>();
    for (const x of [1, 1, 1, 1, -1, -1, -1, 1, 1, 1, 1]) {
        const { entities } = sim.step(go(x, 0));
        const at = entities.find(({ kind }) => kind === 'blade')?.at.x ?? 0;
        seen.add(at > 20 ? 'right' : 'left');
    }
    expect(seen.size).toBe(2);
    expect(sim.snapshot().counters.hits).toBe(0);
});

test('one that joins is in its place at once, and hits nothing on the way', () => {
    const [plow, blade] = spec().kinds;
    const { sim, blade: place } = start(
        world({
            counters: { hits: 0 },
            kinds: [
                { ...plow, carries: [] },
                { ...blade, movement: [{ type: 'mount', ahead: -6 }] },
                { id: 'foe', radius: 0.5 },
            ],
            spawns: [
                { kind: 'plow', tick: 0, at: { x: 20, y: 20 } },
                { kind: 'blade', tick: 0, at: { x: 21, y: 20 } },
                { kind: 'foe', tick: 0, at: { x: 17, y: 20 } },
            ],
            contacts: [
                {
                    first: 'plow',
                    second: 'blade',
                    effects: [{ type: 'join', side: 'second' }],
                },
                {
                    first: 'blade',
                    second: 'foe',
                    effects: [{ type: 'add', counter: 'hits', amount: 1 }],
                },
            ],
        }),
    );
    for (let i = 0; i < 3; i++) sim.step(go(0, 0));
    expect(place().x).toBeCloseTo(-6);
    expect(sim.snapshot().counters.hits).toBe(0);
});

test('it starts out facing the way it is launched, and turns from there', () => {
    const [plow, blade] = spec({ most: 10 }).kinds;
    const {
        sim,
        heading,
        blade: place,
    } = start(
        world({
            kinds: [{ ...plow, movement: undefined }, blade],
            spawns: [
                {
                    kind: 'plow',
                    tick: 0,
                    at: { x: 20, y: 20 },
                    velocity: { x: 0, y: -1 },
                },
            ],
            contacts: [],
        }),
    );
    expect(heading()).toBeCloseTo(-90);
    expect(place().y).toBeCloseTo(-2);
    sim.step(go(0, 0));
    expect(heading()).toBeCloseTo(-90);
});

test('what gains or loses a heading between ticks is drawn facing the newer way', () => {
    const snapshot = start(spec({ most: 30 })).sim.snapshot();
    const [plow] = snapshot.entities;
    const { heading: _, ...plain } = plow;
    const show = (from: typeof plow, to: typeof plow) =>
        interpolate(
            { ...snapshot, entities: [from] },
            { ...snapshot, entities: [to] },
            0.5,
        )[0].heading;
    expect(show(plain, { ...plow, heading: 2 })).toBe(2);
    expect(show({ ...plow, heading: 2 }, plain)).toBeUndefined();
});

test('a mount on something in an orbit keeps to the same side', () => {
    const [plow, blade] = spec().kinds;
    const { sim, find } = start(
        world({
            kinds: [
                { ...plow, movement: undefined, carries: [{ kind: 'moon' }] },
                {
                    id: 'moon',
                    radius: 0.5,
                    movement: [{ type: 'orbit', distance: 6, period: 12 }],
                    carries: [{ kind: 'blade' }],
                },
                blade,
            ],
            spawns: [{ kind: 'plow', tick: 0, at: { x: 20, y: 20 } }],
            contacts: [],
        }),
    );
    for (let i = 0; i < 5; i++) {
        sim.step(go(0, 0));
        const [moon, part] = [find('moon').at, find('blade').at];
        expect(part.x - moon.x).toBeCloseTo(2);
        expect(part.y - moon.y).toBeCloseTo(0);
    }
});
