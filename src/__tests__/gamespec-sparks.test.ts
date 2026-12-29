import { createSimulation } from '../gamespec/simulation';
import { createSparks, forcesOn } from '../gamespec/sparks';
import type { GameSpec } from '../gamespec/spec';

const styles = {
    dust: { colors: ['#999'], size: 0.2 },
    fire: { colors: ['#fff', '#f80'], size: 0.2, weight: 1, becomes: 'dust' },
};
const down = { style: 'fire', way: Math.PI / 2, spread: 0, seconds: 100 };

/** Writes down what is painted, and in which color. */
function canvas() {
    const squares: { color: string; x: number; y: number; wide: number }[] = [];
    const g = {
        fillStyle: '',
        globalAlpha: 1,
        setTransform: () => undefined,
        fillRect(x: number, y: number, wide: number) {
            squares.push({ color: g.fillStyle, x, y, wide });
        },
    };
    return { g: g as unknown as CanvasRenderingContext2D, squares };
}

const spec: GameSpec = {
    version: 1,
    arena: { width: 40, height: 40 },
    counters: {},
    states: ['calm', 'storm'],
    statuses: [{ id: 'blowing', duration: 5, tags: ['windy'] }],
    kinds: [
        { id: 'ship', radius: 1, tags: ['flyer'], gravity: { x: 0, y: 0.01 } },
        { id: 'well', radius: 5 },
        { id: 'fan', radius: 5 },
        { id: 'pad', radius: 5 },
    ],
    spawns: [
        { kind: 'ship', tick: 0, at: { x: 2, y: 2 } },
        { kind: 'well', tick: 0, at: { x: 20, y: 20 } },
    ],
    contacts: [
        {
            first: 'well',
            second: 'flyer',
            effects: [
                { type: 'launch', side: 'second', speed: -0.02, adds: true },
            ],
        },
        {
            first: 'ship',
            second: 'windy',
            state: 'storm',
            effects: [
                { type: 'launch', side: 'first', speed: 0.05, adds: true },
            ],
        },
        // It replaces the speed, so it is a kick and not a force.
        {
            first: 'pad',
            second: 'ship',
            effects: [{ type: 'launch', side: 'second', speed: 1 }],
        },
    ],
    outcomes: [],
};
const entity = (kind: string, statuses?: string[]) => ({
    id: 1,
    kind,
    radius: 5,
    at: { x: 20, y: 20 },
    ...(statuses && { statuses }),
});
function pushAt(
    now: Parameters<ReturnType<typeof forcesOn>>[0],
    x: number,
    y = 20,
) {
    const push = { x: 0, y: 0 };
    forcesOn(spec, 'ship', 10)(now).add?.(x, y, push);
    return push;
}

describe('sparks', () => {
    it('fall by the weight of their style and go out in time', () => {
        const sparks = createSparks(styles, 10);
        for (const style of ['dust', 'fire'])
            sparks.spray({
                ...down,
                style,
                at: { x: 5, y: 5 },
                speed: 0,
                count: 1,
                seconds: 1,
            });
        for (let i = 0; i < 10; i++)
            sparks.move(0.04, { gravity: { x: 0, y: 10 } });
        const { y } = sparks.bodies;
        expect(y[1]).toBe(5);
        expect(y[2]).toBeGreaterThan(5.5);
        let frames = 0;
        while (sparks.move(0.05) && frames < 100) frames++;
        expect(frames).toBeLessThan(20);
    });

    it('splash off the floor, and hard hits kick up another style', () => {
        const sparks = createSparks(styles, 200);
        sparks.spray({ ...down, at: { x: 5, y: 5 }, speed: 20, count: 200 });
        for (let i = 0; i < 20; i++) sparks.move(0.05, {}, () => 6);
        expect(Math.max(...sparks.bodies.y)).toBeLessThanOrEqual(6);
        const { g, squares } = canvas();
        sparks.draw(g, { x: 0, y: 0 }, 10);
        const colors = new Set(squares.map(({ color }) => color));
        expect(colors).toEqual(new Set(['#999', '#fff']));
    });

    it('paints whole pixels, and only what still glows', () => {
        const sparks = createSparks(styles, 10);
        const { g, squares } = canvas();
        sparks.draw(g, { x: 0, y: 0 }, 10);
        expect(squares).toEqual([]);
        sparks.spray({ ...down, at: { x: 5, y: 5 }, speed: 3, count: 25 });
        sparks.move(0.01);
        sparks.draw(g, { x: 3.4, y: 7.7 }, 10.3);
        expect(squares).toHaveLength(10);
        for (const { x, y, wide } of squares)
            expect([x, y, wide].every(Number.isInteger)).toBe(true);
        sparks.clear();
        expect(sparks.move(0.01)).toBe(false);
    });

    it('slows by its drag, and makes a steady jet from parts of a spark', () => {
        const sparks = createSparks(
            { smoke: { colors: ['#fff'], size: 1, drag: 0.9 } },
            2000,
        );
        const smoke = { ...down, style: 'smoke', at: { x: 0, y: 0 }, speed: 9 };
        sparks.spray({ ...smoke, count: 1 });
        const before = sparks.bodies.vy[1];
        for (let i = 0; i < 50; i++) sparks.move(0.02);
        expect(sparks.bodies.vy[1] / before).toBeCloseTo(0.1);
        for (let i = 0; i < 4000; i++) sparks.spray({ ...smoke, count: 0.25 });
        const thrown = sparks.bodies.vy.filter((speed) => speed > 0).length;
        expect(Math.abs(thrown - 1000)).toBeLessThan(150);
    });

    it('names the styles when one is misspelled', () => {
        expect(() =>
            createSparks(styles).spray({
                ...down,
                style: 'fier',
                at: { x: 0, y: 0 },
                speed: 1,
                count: 1,
            }),
        ).toThrow('No spark style is named "fier". There is dust, fire.');
        expect(() =>
            createSparks({ a: { colors: ['#fff'], size: 1, becomes: 'b' } }),
        ).toThrow('No spark style is named "b"');
    });
});

describe('forces read from the rules', () => {
    it('gives gravity in seconds', () => {
        const { gravity } = forcesOn(
            spec,
            'ship',
            10,
        )({ state: 'calm', entities: [] });
        expect(gravity?.y).toBeCloseTo(1);
        expect(
            forcesOn(spec, 'well', 10)({ state: 'calm', entities: [] }).gravity,
        ).toBe(undefined);
    });

    it('pulls toward a well by tag, inside its circle only', () => {
        const now = { state: 'calm', entities: [entity('well')] };
        expect(pushAt(now, 17).x).toBeCloseTo(2);
        expect(pushAt(now, 23).x).toBeCloseTo(-2);
        expect(pushAt(now, 26)).toEqual({ x: 0, y: 0 });
        expect(pushAt(now, 20)).toEqual({ x: 0, y: 0 });
    });

    it('follows the state, and tags that a status gives', () => {
        const blowing = [entity('fan', ['blowing'])];
        const at = (state: string, entities = blowing) =>
            pushAt({ state, entities }, 23).x;
        expect(at('storm')).toBeCloseTo(5);
        expect(at('calm')).toBe(0);
        expect(at('storm', [entity('fan')])).toBe(0);
        expect(at('storm', [entity('pad')])).toBe(0);
        expect(() => pushAt({ entities: blowing }, 23)).toThrow('`state`');
    });

    it('blows one way with a `way`, on either side of the middle', () => {
        const wind: GameSpec = {
            ...spec,
            contacts: [
                {
                    first: 'fan',
                    second: 'ship',
                    effects: [
                        {
                            type: 'launch',
                            side: 'second',
                            speed: 0.05,
                            adds: true,
                            way: { x: 0, y: 3 },
                        },
                    ],
                },
            ],
        };
        for (const x of [17, 20, 23]) {
            const push = { x: 0, y: 0 };
            const now = { state: 'calm', entities: [entity('fan')] };
            forcesOn(wind, 'ship', 10)(now).add?.(x, 20, push);
            expect(push.x).toBeCloseTo(0);
            expect(push.y).toBeCloseTo(5);
        }
    });

    it('leaves out what only pushes when a counter says so', () => {
        const maybe: GameSpec = {
            ...spec,
            counters: { ...spec.counters, on: 0 },
            contacts: spec.contacts?.map((contact) => ({
                ...contact,
                when: {
                    type: 'counter',
                    counter: 'on',
                    comparison: 'at-least',
                    value: 1,
                },
            })),
        };
        const now = { state: 'calm', entities: [entity('well')] };
        expect(pushAt(now, 22)).not.toEqual({ x: 0, y: 0 });
        const push = { x: 0, y: 0 };
        forcesOn(maybe, 'ship', 10)(now).add?.(22, 20, push);
        expect(push).toEqual({ x: 0, y: 0 });
    });

    it('knows launched things, chances, and a status named like a kind', () => {
        const windy: GameSpec = {
            ...spec,
            states: undefined,
            statuses: [{ id: 'fan', duration: 5 }],
            kinds: [
                { id: 'ship', radius: 1 },
                { id: 'fan', radius: 5, tags: ['windy'] },
            ],
            contacts: [
                {
                    first: 'windy',
                    second: 'launched',
                    effects: [
                        {
                            type: 'launch',
                            side: 'second',
                            speed: 0.1,
                            adds: true,
                            chance: 0.5,
                        },
                    ],
                },
            ],
        };
        const push = { x: 0, y: 0 };
        const { add } = forcesOn(
            windy,
            'ship',
            10,
        )({
            entities: [entity('fan')],
        });
        add?.(23, 20, push);
        expect(push.x).toBeCloseTo(5);
    });

    it('moves a spark as the rules move the kind', () => {
        const start = { x: 17, y: 20 };
        const sim = createSimulation({
            ...spec,
            spawns: [
                { kind: 'ship', tick: 0, at: start },
                { kind: 'well', tick: 0, at: { x: 20, y: 20 } },
            ],
        });
        const sparks = createSparks(
            { ship: { colors: ['#fff'], size: 1, weight: 1, drag: 0 } },
            2,
        );
        sparks.spray({ ...down, style: 'ship', at: start, speed: 0, count: 1 });
        const feel = forcesOn(spec, 'ship', 20);
        for (let i = 0; i < 12; i++) {
            const now = sim.snapshot();
            sparks.move(0.05, feel(now));
            sim.step();
        }
        const ship = sim.snapshot().entities.find((e) => e.kind === 'ship');
        expect(sparks.bodies.x[1]).toBeCloseTo(ship?.at.x ?? 0, 0);
        expect(sparks.bodies.y[1]).toBeCloseTo(ship?.at.y ?? 0, 0);
        expect(ship?.at.x).toBeGreaterThan(18);
    });
});
