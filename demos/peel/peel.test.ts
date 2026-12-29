import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createBot } from './bot';
import { ORANGE, type Peel, TABLE, TICKS, createPeel } from './peel';
import { FEW, QUICK, starsFor } from './stars';

/** One steady pull from the lifted corner straight down over the fruit. */
function pullDown(seed: number, pace: number) {
    const peel = createPeel(ORANGE, seed);
    for (let i = 0; i < TICKS / 2; i++) peel.tick();
    const corner = peel
        .loose()
        .reduce((a, b) => (peel.at[b * 3 + 1] > peel.at[a * 3 + 1] ? b : a));
    const hand: [number, number, number] = [
        peel.at[corner * 3],
        peel.at[corner * 3 + 1],
        peel.at[corner * 3 + 2],
    ];
    expect(peel.grab(corner)).toBe(true);
    for (let gone = 0; gone < 2.5 && peel.holding(); gone += pace / TICKS) {
        hand[1] -= pace / TICKS;
        hand[2] += (1.45 - hand[2]) * 0.09;
        peel.pull(hand);
        peel.tick();
    }
    return peel;
}

function finish(seed: number, pace: number, most = 40): Peel {
    const peel = createPeel(ORANGE, seed);
    const think = createBot(peel, pace);
    for (let i = 0; i < most * TICKS && peel.done() < 1; i++) {
        think();
        peel.tick();
    }
    return peel;
}
const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);

test('the net covers the ball, and each bond is in the rings of both its cells', () => {
    const { net } = createPeel(ORANGE, 1);
    expect(net.cells).toBe(10 * ORANGE.detail ** 2 + 2);
    expect(net.lengths.length).toBe((net.cells - 2) * 3);
    expect(net.sides.filter((n) => n === 5)).toHaveLength(12);
    const seen = new Uint8Array(net.lengths.length);
    for (let i = 0; i < net.cells; i++)
        for (let k = 0; k < net.sides[i]; k++) seen[net.bondAt[i * 6 + k]]++;
    expect(seen.every((n) => n === 2)).toBe(true);
});

test('the same orange and the same pull always give the same peel', () => {
    const [one, two] = [pullDown(5, 2), pullDown(5, 2)];
    expect(Array.from(one.at)).toEqual(Array.from(two.at));
    expect(one.done()).toBe(two.done());
});

test('skin that nobody touches stays on', () => {
    const peel = createPeel(ORANGE, 2);
    for (let i = 0; i < 5 * TICKS; i++) peel.tick();
    expect(peel.done()).toBeLessThan(0.01);
    expect(peel.pieces()).toBe(0);
});

test('rolling the orange back and forth never peels it', () => {
    const peel = createPeel(ORANGE, 3);
    for (let i = 0; i < 10 * TICKS; i++) {
        peel.rollBy([0, Math.floor(i / 18) % 2 ? 1 : -1, 0], 0.12);
        peel.tick();
    }
    expect(peel.done()).toBe(0);
});

test('a piece that comes off lies on the table before it is left alone', () => {
    const peel = createPeel(ORANGE, 2);
    const think = createBot(peel, 2.4);
    let landed = 0;
    for (let i = 0; i < 6 * TICKS; i++) {
        think();
        peel.tick();
        for (const cells of peel.takeLanded()) {
            landed++;
            const lowest = Math.min(...cells.map((cell) => peel.at[cell * 3 + 2]));
            expect(lowest - TABLE).toBeLessThan(0.05);
        }
    }
    expect(landed).toBeGreaterThan(0);
});

test('a slow pull lifts more skin than a fast one', () => {
    const lifted = (pace: number) =>
        sum([1, 2, 3, 4].map((seed) => pullDown(seed, pace).done()));
    expect(lifted(1)).toBeGreaterThan(lifted(6) * 1.2);
});

test('hurrying makes more pieces, and either way it can be finished', () => {
    const [slow, fast] = [1, 5].map((pace) =>
        [1, 2].map((seed) => finish(seed, pace)),
    );
    for (const peel of [...slow, ...fast]) expect(peel.done()).toBe(1);
    const pieces = (peels: Peel[]) => sum(peels.map((peel) => peel.pieces()));
    expect(pieces(fast)).toBeGreaterThan(pieces(slow));
});

test('one star each for finishing, few pieces and speed', () => {
    expect(starsFor(QUICK, FEW)).toBe(3);
    expect(starsFor(QUICK + 1, FEW)).toBe(2);
    expect(starsFor(QUICK + 1, FEW + 1)).toBe(1);
});

test('the page takes over touches and has a way to start over', () => {
    const page = readFileSync(join(__dirname, 'main.ts'), 'utf8');
    expect(page).toContain('touchLikeApp(stage)');
    expect(page).toContain('startOver: begin');
});
