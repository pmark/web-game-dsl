import { applyFields } from '../gamespec/fields';

const body = (x: number, y: number, vx = 0, vy = 0, charge = 1) => ({
    count: 1,
    x: [x],
    y: [y],
    vx: [vx],
    vy: [vy],
    charge: [charge],
});

test('pull draws in, negative pull pushes away and swirl turns clockwise', () => {
    const field = { x: 0, y: 0, core: 1 };
    const speed = (extra: object) => {
        const thing = body(10, 0);
        applyFields([{ ...field, ...extra }], thing, 1);
        return [Math.sign(thing.vx[0]), Math.sign(thing.vy[0])];
    };
    expect(speed({ pull: 100 })).toEqual([-1, 0]);
    expect(speed({ pull: -100 })).toEqual([1, 0]);
    // Right of the middle, clockwise is down.
    expect(speed({ swirl: 100 })).toEqual([0, 1]);
});

test('a thing at the square root of the pull keeps its orbit', () => {
    for (const distance of [40, 120]) {
        const thing = body(distance, 0, 0, Math.sqrt(900));
        for (let i = 0; i < 3000; i++) {
            applyFields([{ x: 0, y: 0, pull: 900, core: 1 }], thing, 1 / 60);
            thing.x[0] += thing.vx[0] / 60;
            thing.y[0] += thing.vy[0] / 60;
            const now = Math.hypot(thing.x[0], thing.y[0]);
            expect(Math.abs(now - distance) / distance).toBeLessThan(0.03);
        }
    }
});

test('reach ends a field, and the middle never flings', () => {
    const field = { x: 0, y: 0, pull: 1000, core: 5, reach: 50 };
    const outside = body(50, 0);
    applyFields([field], outside, 1);
    expect(outside.vx[0]).toBe(0);
    const middle = body(0, 0);
    applyFields([field], middle, 1);
    expect(middle.vx[0]).toBeCloseTo(0);
    const pointed = body(0, 0);
    applyFields([{ ...field, core: 0 }], pointed, 1);
    expect(pointed.vx[0]).toBe(0);
});

test('charge turns only charged fields around', () => {
    const push = (charge: number, charged: boolean) => {
        const thing = body(10, 0, 0, 0, charge);
        applyFields([{ x: 0, y: 0, pull: 100, core: 1, charged }], thing, 1);
        return thing.vx[0];
    };
    expect(push(-1, true)).toBeCloseTo(-push(1, true));
    expect(push(0, true)).toBeCloseTo(0);
    expect(push(-1, false)).toBe(push(1, false));
});

test('fields that move each other skip themselves', () => {
    const things = {
        count: 2,
        x: [0, 10],
        y: [0, 0],
        vx: [0, 0],
        vy: [0, 0],
    };
    const fields = things.x.map((x) => ({ x, y: 0, pull: 100, core: 1 }));
    applyFields(fields, things, 1, 'own');
    expect(things.vx[0]).toBeGreaterThan(0);
    expect(things.vx[1]).toBeCloseTo(-things.vx[0]);
});
