import { createCanyon } from '../gamespec/canyon';

const route = [
    { x: 10, y: 10 },
    { x: 30, y: 10 },
    { x: 40, y: 30 },
];
const canyon = createCanyon({
    route,
    half: 4,
    coves: [{ at: { x: 20, y: 4 }, radius: 4 }],
});

test('the course goes through every place, and at and part undo each other', () => {
    for (const place of route)
        expect(canyon.course).toContainEqual(place);
    expect(canyon.at(0)).toEqual(route[0]);
    expect(canyon.at(1)).toEqual(route[2]);
    for (const part of [0.1, 0.5, 0.9])
        expect(canyon.part(canyon.at(part))).toBeCloseTo(part, 1);
});

test('beside is to the right of someone who travels it', () => {
    // It starts out to the right of the screen, so its right is down.
    expect(canyon.at(0, 3).y).toBeGreaterThan(12);
    expect(canyon.at(0, -3).y).toBeLessThan(8);
});

test('room is open water in the canyon and its coves, and rock elsewhere', () => {
    expect(canyon.room(canyon.at(0.5))).toBeCloseTo(4, 1);
    expect(canyon.room({ x: 20, y: 2 })).toBeGreaterThan(1);
    expect(canyon.room({ x: 10, y: 30 })).toBeLessThan(0);
});

test('the banks touch the water without a gap that something could slip through', () => {
    const radius = 1;
    const banks = canyon.banks(radius);
    for (const at of banks) {
        expect(canyon.room(at)).toBeLessThanOrEqual(0.05 - radius);
        const nearest = Math.min(
            ...banks
                .filter((other) => other !== at)
                .map((other) => Math.hypot(other.x - at.x, other.y - at.y)),
        );
        // Something of radius 1 needs 4 between their middles.
        expect(nearest).toBeLessThan(3);
    }
    // The mouth of the cove stays open.
    expect(
        banks.every((at) => Math.hypot(at.x - 20, at.y - 7) > 2),
    ).toBe(true);
});

test('refuses a canyon that goes nowhere', () => {
    expect(() => createCanyon({ route: route.slice(0, 1), half: 4 })).toThrow(
        'Invalid canyon',
    );
    expect(() => createCanyon({ route, half: 0 })).toThrow('Invalid canyon');
});
