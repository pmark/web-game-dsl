/**
 * Honey Hurry: carry pollen home before the rain washes it off.
 *
 * Each flower in a load is worth two more than the last, so a big load is worth
 * far more than two small ones, and there is more to lose. Speeds are arena units
 * per tick and durations are ticks, at 20 per second.
 */
import type { GameSpec, Spawn } from '../../src/gamespec/spec';

export const GOAL = 140;
/** Ticks from one downpour to the next. There are 20 in a second. */
export const RAIN_EVERY = 240;
/** The clouds come this many ticks before the rain, and the sky darkens until then. */
export const WARNING = 80;
const FIRST_DROPS = 45;
const POURS_FOR = 30;
/** The first day lasts this many ticks, and each day after it is a little shorter. */
const LASTS = 1200;
const SHORTER = 40;
const dayOf = (level: number) => LASTS - SHORTER * (level - 1);

/** Clouds, a few first drops, and then the downpour. They only show what is coming. */
function weather(lasts: number): Spawn[] {
    const shown: Spawn[] = [];
    const drop = (tick: number, n: number): Spawn => ({
        kind: 'drop',
        tick,
        // Spread out without looking like a pattern.
        at: { x: 1 + 22 * ((n * 0.7549) % 1), y: 1 + 18 * ((n * 0.5698) % 1) },
        velocity: { x: -0.08, y: 0.6 },
    });
    let n = 0;
    for (let rain = RAIN_EVERY; rain < lasts; rain += RAIN_EVERY) {
        shown.push({
            kind: 'cloud',
            tick: rain - WARNING,
            at: { x: 12, y: 1 },
            velocity: { x: 0, y: 0.015 },
        });
        for (let tick = rain - FIRST_DROPS; tick < rain; tick += 3)
            shown.push(drop(tick, n++));
        for (let tick = rain; tick < rain + POURS_FOR; tick++)
            for (let i = 0; i < 4; i++) shown.push(drop(tick, n++));
    }
    return shown;
}

export const specFor = (seed: number, level = 1): GameSpec => ({
    version: 1,
    seed,
    arena: { width: 24, height: 24 },
    // `sky` is the light that is left before the rain. `lost` counts what it washed away.
    counters: {
        honey: 0,
        pollen: 0,
        nectar: 0,
        lost: 0,
        shower: 12,
        time: dayOf(level) / 20,
        sky: RAIN_EVERY,
    },
    limits: { entities: 120 },
    kinds: [
        { id: 'hive', radius: 1.6 },
        { id: 'flower', radius: 0.65, tags: ['bloom'] },
        {
            id: 'meadow',
            radius: 0.1,
            emitter: { kind: 'flower', cooldown: 35, place: 'anywhere' },
        },
        {
            id: 'bee',
            radius: 0.65,
            movement: [{ type: 'pointer', speed: 0.26 }],
        },
        { id: 'cloud', radius: 1, lifetime: WARNING + POURS_FOR },
        { id: 'drop', radius: 0.3, lifetime: 7 },
    ],
    spawns: [
        { kind: 'bee', tick: 0, at: { x: 12, y: 15 } },
        { kind: 'hive', tick: 0, at: { x: 12, y: 12 } },
        { kind: 'meadow', tick: 0, at: { x: 12, y: 12 } },
        ...Array.from({ length: 10 }, (_, i) => ({
            kind: 'flower',
            tick: 0,
            at: {
                x:
                    12 +
                    (6 + (i % 2) * 3) *
                        Math.cos((i * Math.PI) / 5 + seed * 0.1),
                y:
                    12 +
                    (6 + (i % 2) * 3) *
                        Math.sin((i * Math.PI) / 5 + seed * 0.1),
            },
        })),
        ...weather(dayOf(level)),
    ],
    contacts: [
        {
            first: 'bee',
            second: 'bloom',
            effects: [
                { type: 'remove', side: 'second' },
                { type: 'add', counter: 'pollen', amount: 1 },
                { type: 'add', counter: 'nectar', amount: 2, times: 'pollen' },
                { type: 'add', counter: 'nectar', amount: -1 },
            ],
        },
        {
            first: 'bee',
            second: 'hive',
            effects: [
                { type: 'add', counter: 'honey', amount: 1, times: 'nectar' },
                { type: 'set', counter: 'pollen', to: 0 },
                { type: 'set', counter: 'nectar', to: 0 },
            ],
        },
    ],
    timers: [
        {
            at: 1,
            every: 1,
            effects: [{ type: 'add', counter: 'sky', amount: -1 }],
        },
        // It clears up once the rain has stopped.
        {
            at: RAIN_EVERY + POURS_FOR,
            every: RAIN_EVERY,
            effects: [
                { type: 'set', counter: 'sky', to: RAIN_EVERY - POURS_FOR },
            ],
        },
        {
            at: 20,
            every: 20,
            effects: [
                { type: 'add', counter: 'shower', amount: -1 },
                { type: 'add', counter: 'time', amount: -1 },
            ],
        },
        {
            at: RAIN_EVERY,
            every: RAIN_EVERY,
            effects: [
                { type: 'add', counter: 'lost', amount: 1, times: 'nectar' },
                { type: 'set', counter: 'pollen', to: 0 },
                { type: 'set', counter: 'nectar', to: 0 },
                { type: 'set', counter: 'shower', to: 12 },
            ],
        },
    ],
    outcomes: [
        {
            result: 'won',
            when: {
                type: 'counter',
                counter: 'honey',
                comparison: 'at-least',
                value: GOAL,
            },
        },
        { result: 'lost', when: { type: 'tick', atLeast: dayOf(level) } },
    ],
});
