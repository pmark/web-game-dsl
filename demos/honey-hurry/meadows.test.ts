import { playOut } from '../../src/gamespec/trials';
import { game } from './game';
import { judge } from './judge';
import { grow } from './later';
import { LEVELS, goalOf, maker, meadowFor, recipes } from './meadows';
import { picks } from './picks';
import { human, keeper } from './player';
import { FIRST } from './spec';

const levels = Array.from({ length: LEVELS }, (_, i) => i + 1);

test('there are a hundred levels, each with a name and a mix of its own', () => {
    expect(LEVELS).toBe(100);
    expect(picks).toHaveLength(LEVELS);
    expect(game.next?.(LEVELS + 1)).toBeUndefined();
    const unique = (all: readonly string[]) => new Set(all).size;
    expect(unique(recipes.map(({ name }) => name))).toBe(LEVELS);
    const mixes = recipes.map(({ parts, twists }) =>
        [...[...parts].sort(), '|', ...[...twists].sort()].join(' '),
    );
    expect(unique(mixes)).toBe(LEVELS);
    expect(meadowFor(1)).toEqual(FIRST);
});

test('each asks for more honey than the last', () => {
    for (const level of levels.slice(1)) {
        expect(game.next?.(level)?.counters.goal).toBe(goalOf(level));
        expect(goalOf(level)).toBeGreaterThan(goalOf(level - 1));
    }
});

test('something new comes along every ten levels, alone', () => {
    const words = recipes.map(({ parts, twists }) => [...parts, ...twists]);
    const NEW = 'toadstool web wind hedgehog bud bear drift wasp'.split(' ');
    NEW.forEach((word, i) => {
        const first = (i + 1) * 10;
        expect(words.findIndex((all) => all.includes(word))).toBe(first);
        expect(words[first]).toEqual([word]);
    });
});

test('the rival queen is the boss of every tenth level, and of no other', () => {
    for (const level of levels)
        expect([level, !!meadowFor(level).rival]).toEqual([
            level,
            level % 10 === 0,
        ]);
});

test('they get harder', () => {
    const ease = (from: number) =>
        picks.slice(from, from + 20).reduce((sum, one) => sum + one.ease, 0) /
        20;
    const eases = [0, 20, 40, 60, 80].map(ease);
    expect(eases).toEqual([...eases].sort((a, b) => b - a));
    expect(eases[0] - eases[4]).toBeGreaterThan(0.2);
});

test('they are as hard as when they were chosen', () => {
    // All of them take a minute, and a changed rule shows in these.
    for (const level of [2, 15, 28, 46, 69, 100])
        expect([judge(meadowFor(level))?.ease, level]).toEqual([
            picks[level - 1].ease,
            level,
        ]);
}, 180_000);

test('somebody wins each of the last ten', () => {
    for (const level of levels.slice(-10)) {
        const spec = grow(meadowFor(level));
        const won = [0, 1, 2, 3, 4, 5, 6].some(
            (seed) =>
                playOut(spec, seed ? human(keeper, seed, 1.2) : keeper())
                    .result === 'won',
        );
        expect([level, won]).toEqual([level, true]);
    }
}, 180_000);

test('nothing that stands still starts inside something else', () => {
    for (const level of levels) {
        const { hive, things, toadstools = [], buds = [] } = meadowFor(level);
        const all = [
            { at: hive, radius: 1.6 },
            ...things
                .filter(({ kind }) => kind !== 'crack')
                .map(({ kind, at }) => ({
                    at,
                    radius: kind === 'log' ? 0.7 : 1.3,
                })),
            ...toadstools.map((at) => ({ at, radius: 1.9 })),
            ...buds.map((at) => ({ at, radius: 1.6 })),
        ];
        all.forEach((one, i) => {
            for (const two of all.slice(i + 1))
                expect(
                    Math.hypot(one.at.x - two.at.x, one.at.y - two.at.y),
                ).toBeGreaterThan(one.radius + two.radius);
        });
    }
});
