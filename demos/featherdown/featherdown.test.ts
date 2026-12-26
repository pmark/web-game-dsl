import { createSimulation } from '../../src/gamespec/simulation.js';
import { playOut, runTrials } from '../../src/gamespec/trials.js';
import { autopilot, players, specFor } from './bot.js';
import { FEATHER, SAFE, TANK, game } from './game.js';
import { STEP, type Site, WIDTH, WORTH, groundAt, survey } from './land.js';
import { createPilot, landerIn } from './pilot.js';
import { CRASH, goOn, start } from './trip.js';

const SEEDS = Array.from({ length: 30 }, (_, seed) => seed);

/** A flat place with one pad in the middle, for one rule at a time. */
const flat = (more: Partial<Site> = {}): Site => ({
    depth: 1,
    ground: Array.from({ length: WIDTH / STEP + 1 }, () => 36),
    pads: [{ worth: 3, at: { x: 12, y: 36 }, half: 2 }],
    moonlets: [],
    vents: [],
    gravity: 0.0015,
    start: { at: { x: 12, y: 35 }, velocity: { x: 0, y: 0.01 } },
    ...more,
});
/** Falls from `start` without burning. */
const drop = (site: Site, fuel = TANK) =>
    playOut(game(site, fuel), () => undefined);
const arriving = (x: number, y: number, at = { x: 12, y: 35.1 }) =>
    flat({ gravity: 1e-9, start: { at, velocity: { x, y } } });

test('a seed always makes the same places, and each has three pads', () => {
    for (const seed of SEEDS)
        for (const depth of [1, 4, 7, 12]) {
            const site = survey(seed, depth);
            expect(survey(seed, depth)).toEqual(site);
            expect(site.pads.map(({ worth }) => worth).sort()).toEqual([
                ...WORTH,
            ]);
            for (const { at, half } of site.pads)
                for (let x = at.x - half; x <= at.x + half; x += STEP)
                    expect(groundAt(site.ground, x)).toBe(at.y);
        }
});

test('every place can be landed on', () => {
    for (const seed of SEEDS.slice(0, 5))
        for (let depth = 1; depth <= 8; depth++) {
            const site = survey(seed, depth);
            const landed = WORTH.some((worth) => {
                const pilot = createPilot();
                const stick = autopilot(site, worth);
                const { result } = playOut(
                    game(site, TANK),
                    (now, order) => {
                        pilot.steer(now, stick(now), order);
                        return undefined;
                    },
                    3000,
                );
                return result === 'won';
            });
            if (!landed) throw new Error(`Seed ${seed}, landing ${depth}`);
        }
});

test('flying with care wins, and neither doing nothing nor mashing does', () => {
    const won = Object.fromEntries(
        Object.entries(players).map(([name, player]) => [
            name,
            runTrials({ spec: specFor, player, seeds: 20 }).won,
        ]),
    );
    expect(won.idle).toBe(0);
    expect(won.masher).toBeLessThanOrEqual(1);
    expect(won.careful).toBeGreaterThanOrEqual(17);
    expect(won.greedy).toBeGreaterThanOrEqual(17);
});

test('how fast it touches a pad decides, sideways as much as down', () => {
    expect(drop(arriving(0, FEATHER * 0.9)).end.counters).toMatchObject({
        landed: 3,
        feather: 1,
    });
    expect(drop(arriving(0, SAFE * 0.95)).end.counters).toMatchObject({
        landed: 3,
        feather: 0,
    });
    expect(drop(arriving(0, SAFE * 1.05)).result).toBe('lost');
    expect(drop(arriving(SAFE, SAFE * 0.5)).result).toBe('lost');
});

test('a soft touch on rock is no landing, and without fuel it is the end', () => {
    const start = { at: { x: 4, y: 35 }, velocity: { x: 0, y: 0 } };
    const beside = flat({ start });
    const resting = playOut(game(beside, TANK), () => undefined, 300);
    expect(resting.result).toBe('stuck');
    expect(landerIn(resting.end)?.at.y).toBeCloseTo(35.2, 1);
    const stranded = game(beside, 1);
    const sim = createSimulation(stranded);
    sim.order({ command: 'thrust', target: 1, aim: { x: 0, y: 1 } });
    while (sim.snapshot().tick < 300 && sim.snapshot().status === 'running')
        sim.step();
    expect(sim.snapshot().status).toBe('lost');
});

test('with an empty tank, the edge of a pad is a landing and no wreck', () => {
    const site = flat({
        start: { at: { x: 13.8, y: 35.15 }, velocity: { x: 0, y: 0 } },
    });
    const sim = createSimulation(game(site, 1));
    sim.order({ command: 'thrust', target: 1, aim: { x: 0, y: -1 } });
    while (sim.snapshot().status === 'running') sim.step();
    expect(sim.snapshot().status).toBe('won');
    expect(landerIn(sim.snapshot())).toBeDefined();
});

test('it never lands and breaks up at once', () => {
    let wrecks = 0;
    for (let x = 13; x < 16; x += 0.05) {
        const site = flat({
            start: { at: { x, y: 34 }, velocity: { x: -0.012, y: 0 } },
        });
        const sim = createSimulation(game(site, 1));
        sim.order({ command: 'thrust', target: 1, aim: { x: 0, y: -1 } });
        while (sim.snapshot().tick < 600 && sim.snapshot().status === 'running')
            sim.step();
        if (sim.snapshot().status === 'won')
            expect(landerIn(sim.snapshot())).toBeDefined();
        else wrecks++;
    }
    expect(wrecks).toBeGreaterThan(0);
});

test('a pad still counts with an empty tank', () => {
    const sim = createSimulation(game(flat(), 1));
    sim.order({ command: 'thrust', target: 1, aim: { x: 0, y: -1 } });
    while (sim.snapshot().status === 'running') sim.step();
    expect(sim.snapshot()).toMatchObject({
        status: 'won',
        counters: { fuel: 0 },
    });
});

test('a moonlet pulls, and a vent pushes only while it blows', () => {
    const still = { x: 0, y: 0 };
    const drift = (more: Partial<Site>, ticks: number) => {
        const sim = createSimulation(
            game(flat({ gravity: 1e-9, ...more }), TANK),
        );
        for (let i = 0; i < ticks; i++) sim.step();
        return landerIn(sim.snapshot())?.at ?? still;
    };
    const near = { start: { at: { x: 12, y: 20 }, velocity: still } };
    const pulled = drift({ ...near, moonlets: [{ x: 17, y: 20 }] }, 60);
    expect(pulled.x).toBeGreaterThan(13);
    const over = {
        start: { at: { x: 12, y: 33 }, velocity: still },
        vents: [{ x: 12, y: 36 }],
    };
    expect(drift(over, 149).y).toBeCloseTo(33);
    expect(drift(over, 180).y).toBeLessThan(32.5);
});

test('landing pays in points and fuel, a crash costs fuel, and none ends the trip', () => {
    const { end: feather } = drop(arriving(0, 0.02), 300);
    const next = goOn({ ...start, fuel: 300 }, feather);
    expect(next).toMatchObject({ depth: 2, score: 300, landings: 1 });
    expect(next.fuel).toBeGreaterThan(300);
    const { end: crashed } = drop(arriving(0, 0.2), 200);
    const again = goOn({ ...start, fuel: 200 }, crashed);
    expect(again).toMatchObject({ depth: 1, score: 0, fuel: 200 - CRASH });
    expect(goOn(again, drop(arriving(0, 0.2), again.fuel).end).fuel).toBe(0);
});
