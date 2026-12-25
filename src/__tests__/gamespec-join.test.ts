import { type GameSnapshot, createSimulation } from '../gamespec/simulation';
import {
    type Contact,
    type EntityKind,
    type GameSpec,
    type Point,
    parseGameSpec,
} from '../gamespec/spec';

const at = (x: number, y = 20): Point => ({ x, y });
const gap = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

const pal = {
    id: 'pal',
    radius: 0.5,
    movement: [{ type: 'follow', distance: 1, speed: 2, trail: true }],
} as const satisfies EntityKind;
const recruit: Contact = {
    first: 'hero',
    second: 'pal',
    effects: [{ type: 'join', side: 'second' }],
};

/** A hero at x 5 who goes where the pointer is, and pals to its right. */
const game = ({
    kinds = [pal],
    contacts = [recruit],
    spawns = [6, 8, 10].map((x) => ({ kind: 'pal', tick: 0, at: at(x) })),
    ...rest
}: Partial<GameSpec> = {}) =>
    createSimulation({
        version: 1,
        arena: { width: 40, height: 40 },
        counters: {},
        kinds: [
            {
                id: 'hero',
                radius: 0.5,
                movement: [{ type: 'pointer', speed: 0.5 }],
            },
            ...kinds,
        ],
        spawns: [{ kind: 'hero', tick: 0, at: at(5) }, ...spawns],
        contacts,
        outcomes: [],
        ...rest,
    });
type Game = ReturnType<typeof game>;

function go(sim: Game, ticks: number, to?: Point) {
    let now = sim.snapshot();
    for (let tick = 0; tick < ticks; tick++) now = sim.step(to);
    return now;
}
const ids = ({ entities }: GameSnapshot) => entities.map(({ id }) => id);
const find = ({ entities }: GameSnapshot, id: number) => {
    const entity = entities.find((one) => one.id === id);
    if (!entity) throw new Error(`#${id} is gone`);
    return entity;
};

test('nothing follows until it joins, and then all walk in a line', () => {
    const sim = game();
    const still = go(sim, 5);
    expect([3, 4].map((id) => find(still, id).at)).toEqual([at(8), at(10)]);
    const now = go(sim, 70, at(35));
    expect(find(now, 1).at).toEqual(at(35));
    [2, 3, 4].forEach((id, place) => {
        const { x, y } = find(now, id).at;
        expect(x).toBeCloseTo(34 - place);
        expect(y).toBeCloseTo(20);
    });
});

test('without a trail they all heel at the same spot', () => {
    const movement = [{ type: 'follow', distance: 1, speed: 2 }] as const;
    const now = go(game({ kinds: [{ ...pal, movement }] }), 70, at(35));
    for (const id of [2, 3, 4]) expect(find(now, id).at.x).toBeCloseTo(34);
});

test('the line closes up when one leaves', () => {
    const sim = game({
        commands: [
            {
                id: 'drop',
                target: 'pal',
                effects: [{ type: 'remove', side: 'first' }],
            },
        ],
    });
    go(sim, 70, at(35));
    sim.order({ command: 'drop', target: 2 });
    const now = go(sim, 6, at(36));
    expect(ids(now)).toEqual([1, 3, 4]);
    expect(find(now, 3).at.x).toBeCloseTo(35);
    expect(find(now, 4).at.x).toBeCloseTo(34);
});

test('carried ones can trail too', () => {
    const now = go(
        game({
            kinds: [
                pal,
                { id: 'cart', radius: 1, carries: [{ kind: 'pal', count: 3 }] },
            ],
            spawns: [{ kind: 'cart', tick: 0, at: at(20) }],
            contacts: [],
        }),
        20,
    );
    const cart = now.entities.find(({ kind }) => kind === 'cart');
    const pals = now.entities.filter(({ kind }) => kind === 'pal');
    expect(pals).toHaveLength(3);
    pals.forEach(({ at }, place) =>
        expect(gap(at, (pals[place - 1] ?? cart).at)).toBeLessThanOrEqual(1),
    );
});

test('one that touches a follower joins the leader, once', () => {
    // Only the pals touch, so the last one has to come in through another.
    const sim = game({
        contacts: [
            recruit,
            {
                first: 'pal',
                second: 'pal',
                effects: [{ type: 'join', side: 'second' }],
            },
        ],
        spawns: [6, 6.8].map((x) => ({ kind: 'pal', tick: 0, at: at(x) })),
    });
    const now = go(sim, 40, at(20));
    expect([2, 3].map((id) => find(now, id).at.x)).toEqual([
        expect.closeTo(19),
        expect.closeTo(18),
    ]);
});

test('two that ask to join each other do not get stuck in a loop', () => {
    const both: Contact = {
        first: 'pal',
        second: 'pal',
        effects: [
            { type: 'join', side: 'first' },
            { type: 'join', side: 'second' },
        ],
    };
    const sim = game({
        contacts: [both],
        spawns: [20, 20.5].map((x) => ({ kind: 'pal', tick: 0, at: at(x) })),
    });
    // The first request wins, so #2 follows #3 and goes last.
    expect(ids(go(sim, 3))).toEqual([1, 3, 2]);
});

test('one with a new owner leaves with it, and keeps what it carries', () => {
    const wagon = { ...pal, id: 'wagon', carries: [{ kind: 'pal' }] };
    const hired: Contact = { ...recruit, second: 'wagon' };
    const sim = game({
        kinds: [pal, wagon],
        contacts: [hired],
        spawns: [{ kind: 'wagon', tick: 0, at: at(6) }],
        commands: [
            {
                id: 'fall',
                target: 'hero',
                effects: [{ type: 'remove', side: 'first' }],
            },
        ],
    });
    const now = go(sim, 40, at(20));
    expect(now.entities.map(({ kind }) => kind)).toEqual([
        'hero',
        'wagon',
        'pal',
    ]);
    expect(find(now, 3).at.x).toBeCloseTo(18);
    sim.order({ command: 'fall', target: 1 });
    expect(sim.step().entities).toEqual([]);
});

test('an orbiter starts from the side it joined on', () => {
    const moon = {
        id: 'moon',
        radius: 0.5,
        movement: [{ type: 'orbit', distance: 2, period: 100000 }],
    } as const;
    const sim = game({
        kinds: [moon],
        contacts: [{ ...recruit, second: 'moon' }],
        spawns: [{ kind: 'moon', tick: 0, at: at(5, 20.9) }],
    });
    const { x, y } = find(go(sim, 2), 2).at;
    expect(x).toBeCloseTo(5, 2);
    expect(y).toBeCloseTo(22, 2);
});

test('a launch ends, so it does not drift off once it is close', () => {
    const sim = game({
        spawns: [{ kind: 'pal', tick: 0, at: at(6.5), velocity: at(-1, 0) }],
    });
    const now = go(sim, 10);
    expect(gap(find(now, 2).at, at(5))).toBeLessThanOrEqual(1);
});

test('several trail rules all follow the one ahead', () => {
    const rule = { type: 'follow', speed: 2, trail: true } as const;
    const movement = [
        { ...rule, distance: 6 },
        { ...rule, distance: 1 },
    ];
    const now = go(game({ kinds: [{ ...pal, movement }] }), 80, at(35));
    [2, 3, 4].forEach((id, place) =>
        expect(find(now, id).at.x).toBeCloseTo(34 - place),
    );
});

test('one that is busy with an earlier rule is out of the line', () => {
    const flee = {
        type: 'flee',
        target: 'fox',
        range: 99,
        speed: 0.1,
    } as const;
    const now = go(
        game({
            kinds: [
                { ...pal, id: 'shy', movement: [flee, ...pal.movement] },
                pal,
                { id: 'fox', radius: 0.5 },
            ],
            contacts: [recruit, { ...recruit, second: 'shy' }],
            spawns: [
                { kind: 'shy', tick: 0, at: at(5.9) },
                { kind: 'pal', tick: 0, at: at(5, 20.9) },
                { kind: 'fox', tick: 0, at: at(10) },
            ],
        }),
        40,
        at(5, 35),
    );
    // The shy one keeps running from the fox, so the next heels at the hero.
    expect(gap(find(now, 2).at, at(5, 35))).toBeGreaterThan(5);
    expect(gap(find(now, 3).at, at(5, 35))).toBeCloseTo(1);
});

test('a launched leader with followers is not retired as a stray shot', () => {
    const ship = { id: 'ship', radius: 0.5 };
    const sim = game({
        kinds: [pal, ship],
        contacts: [{ ...recruit, first: 'ship' }],
        spawns: [
            { kind: 'ship', tick: 0, at: at(20), velocity: at(1, 0) },
            { kind: 'pal', tick: 0, at: at(21) },
        ],
    });
    expect(find(go(sim, 150), 2).at.x).toBe(170);
});

test('one that joins and grows at a wall is moved inside', () => {
    const giant = { id: 'giant', duration: 50, size: 4 };
    const sim = game({
        statuses: [giant],
        kinds: [{ id: 'still', radius: 0.5 }],
        contacts: [
            {
                first: 'hero',
                second: 'still',
                effects: [
                    { type: 'join', side: 'second' },
                    { type: 'apply', side: 'second', status: 'giant' },
                ],
            },
        ],
        spawns: [{ kind: 'still', tick: 0, at: at(0.5) }],
    });
    expect(find(go(sim, 20, at(1)), 2).at.x).toBe(2);
});

test('nothing joins an owner that is removed in the same tick', () => {
    const sim = game({
        contacts: [
            {
                ...recruit,
                effects: [
                    { type: 'join', side: 'second' },
                    { type: 'remove', side: 'first' },
                ],
            },
        ],
        spawns: [6, 9].map((x) => ({ kind: 'pal', tick: 0, at: at(x) })),
    });
    expect(ids(go(sim, 5, at(9)))).toEqual([2, 3]);
});

test('names and values are checked', () => {
    const spec = (over: object) => ({
        version: 1,
        arena: { width: 9, height: 9 },
        counters: {},
        kinds: [{ id: 'hero', radius: 1 }, pal],
        spawns: [],
        contacts: [recruit],
        outcomes: [],
        ...over,
    });
    expect(() => parseGameSpec(spec({}))).not.toThrow();
    expect(() => parseGameSpec(spec({ contacts: [] }))).toThrow(
        'nothing carries this kind or turns into it, and it never joins',
    );
    const timer = {
        at: 1,
        target: 'pal',
        effects: [{ type: 'join', side: 'first' }],
    };
    expect(() => parseGameSpec(spec({ timers: [timer] }))).toThrow(
        'timers[0].effects[0].type',
    );
    const movement = [{ ...pal.movement[0], trail: 'yes' }];
    expect(() =>
        parseGameSpec(
            spec({
                kinds: [
                    { id: 'hero', radius: 1 },
                    { ...pal, movement },
                ],
            }),
        ),
    ).toThrow('kinds[1].movement[0].trail');
});
