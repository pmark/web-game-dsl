import { createSimulation } from '../../src/gamespec/simulation';
import type { GameSnapshot } from '../../src/gamespec/simulation';
import { playOut, runTrials } from '../../src/gamespec/trials';
import { players } from './bot';
import { game } from './game';
import { LEVELS, MOST_ICE, specFor } from './spec';

const SEEDS = [1, 2, 3, 4, 5, 6];

test('level 1 is won by matching, also when seeing it late, but not by waiting', () => {
    const wins = (name: keyof typeof players) =>
        runTrials({
            spec: (seed) => specFor(seed),
            player: players[name],
            seeds: SEEDS,
        });
    expect(wins('matchmaker').won).toBe(SEEDS.length);
    expect(wins('late').won).toBe(SEEDS.length);
    expect(wins('idle').lost).toBe(SEEDS.length);
});

test('the last level can be won, and a run repeats', () => {
    const hard = SEEDS.map((seed) =>
        playOut(specFor(seed, LEVELS), players.matchmaker()),
    );
    expect(
        hard.filter(({ result }) => result === 'won').length,
    ).toBeGreaterThan(3);
    const spec = specFor(3);
    expect(playOut(spec, players.matchmaker())).toEqual(
        playOut(spec, players.matchmaker()),
    );
    expect(game.next?.(LEVELS)).toBeDefined();
    expect(game.next?.(LEVELS + 1)).toBeUndefined();
});

/** Every pair of neighboring ticks of some runs. */
function* steps(player: keyof typeof players) {
    for (const seed of SEEDS) {
        const sim = createSimulation(specFor(seed));
        const play = players[player]();
        let before = sim.snapshot();
        while (before.status === 'running') {
            const after = sim.step(play(before, sim.order, sim.can));
            yield [before, after] as const;
            before = after;
        }
    }
}
const count = ({ entities }: GameSnapshot, kind: string) =>
    entities.filter((one) => one.kind === kind).length;

test('puffs shiver before they freeze, and too much ice loses', () => {
    for (const [before, after] of steps('idle')) {
        const froze = count(after, 'ice') - count(before, 'ice');
        if (froze > 0)
            expect(
                before.entities.filter(({ kind }) => kind.startsWith('cold'))
                    .length,
            ).toBeGreaterThanOrEqual(froze);
        if (after.status === 'lost')
            expect(count(after, 'ice')).toBeGreaterThanOrEqual(MOST_ICE);
    }
});

test('a chain pays more, and ends by itself', () => {
    let longest = 0;
    for (const [before, after] of steps('matchmaker')) {
        const { chain, warmth } = after.counters;
        longest = Math.max(longest, chain);
        expect(chain).toBe(count(after, 'beat'));
        if (warmth > before.counters.warmth)
            expect(warmth - before.counters.warmth).toBeGreaterThanOrEqual(
                chain,
            );
    }
    expect(longest).toBeGreaterThan(2);
});
