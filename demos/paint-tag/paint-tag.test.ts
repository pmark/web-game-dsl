import { burstsFor } from '../../src/gamespec/bursts';
import type { GameSnapshot } from '../../src/gamespec/simulation';
import { playOut, runTrials } from '../../src/gamespec/trials';
import { players } from './bot';
import { game } from './game';
import { ARENA, HEARTS, LEVELS, rules } from './spec';

const SEEDS = 8;
const winsOf = (name: keyof typeof players, level: number) =>
    runTrials({
        spec: (seed) => rules(level, seed),
        player: players[name],
        seeds: SEEDS,
    }).won;
const of = ({ entities }: GameSnapshot, kind: string) =>
    entities.filter((one) => one.kind === kind);

test('the field is as large as the bots think', () => {
    expect(rules(1).arena).toEqual(ARENA);
});

test('the first level is easy, also for someone who reacts late', () => {
    expect(winsOf('leader', 1)).toBeGreaterThanOrEqual(6);
    expect(winsOf('slow', 1)).toBeGreaterThanOrEqual(5);
    expect(winsOf('idle', 1)).toBe(0);
});

test('waiting for a crowd beats running to the nearest can', () => {
    const waits = winsOf('leader', 5);
    expect(waits).toBeGreaterThanOrEqual(5);
    expect(waits).toBeGreaterThanOrEqual(winsOf('hasty', 5) + 3);
});

test('every level can be won as people get it, also by someone who reacts late', () => {
    for (let level = 1; level <= LEVELS; level++)
        for (const name of ['leader', 'slow'] as const) {
            const { result } = playOut(rules(level), players[name]());
            expect([level, name, result]).toEqual([level, name, 'won']);
        }
});

test('a can splashes the whole gang at once, and sets off a can in its ring', () => {
    const spec = rules(1);
    const { end } = playOut(
        {
            ...spec,
            spawns: [
                { kind: 'you', tick: 0, at: { x: 9, y: 11 } },
                { kind: 'can', tick: 0, at: { x: 9, y: 9 } },
                { kind: 'can', tick: 0, at: { x: 9, y: 6 } },
                // Out of reach of the first can, and in reach of the second.
                { kind: 'teal', tick: 0, at: { x: 8, y: 4 } },
                { kind: 'teal', tick: 0, at: { x: 10, y: 4 } },
            ],
        },
        () => ({ x: 9, y: 9 }),
        14,
    );
    expect(of(end, 'can')).toHaveLength(0);
    expect(end.counters.painted).toBe(2);
    expect(of(end, 'teal')).toHaveLength(0);
});

test('every lost heart shows, and is followed by a safe moment', () => {
    const lost: number[] = [];
    const shown: number[] = [];
    let before: GameSnapshot | undefined;
    const spec = rules(1);
    playOut(spec, (now) => {
        if (before && now.counters.hearts < before.counters.hearts)
            lost.push(now.tick);
        const { bursts } = game;
        if (before && bursts)
            for (const { burst } of burstsFor(spec, bursts, before, now))
                if (burst === 'ouch') shown.push(now.tick);
        before = now;
        return undefined;
    });
    // The run stops at the third, which has the sound of a lost game.
    expect(lost).toHaveLength(HEARTS - 1);
    expect(shown).toHaveLength(HEARTS - 1);
    shown.forEach((tick, i) => expect(tick - lost[i]).toBeLessThanOrEqual(2));
    expect(lost[1] - lost[0]).toBeGreaterThanOrEqual(40);
});

test('a coral dot that is tagged turns teal', () => {
    const spec = rules(1);
    const { end } = playOut(
        {
            ...spec,
            spawns: [
                { kind: 'coral', tick: 0, at: { x: 0.6, y: 0.6 } },
                { kind: 'teal', tick: 0, at: { x: 3, y: 3 } },
            ],
        },
        () => undefined,
        120,
    );
    expect(of(end, 'coral')).toHaveLength(0);
    expect(of(end, 'teal')).toHaveLength(2);
});
