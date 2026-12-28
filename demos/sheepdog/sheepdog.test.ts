import { playOut, runTrials } from '../../src/gamespec/trials';
import { players, specFor } from './bot';
import { MOST_EATEN, SHEEP } from './spec';

const SEEDS = 10;
const trialsOf = (name: keyof typeof players) =>
    runTrials({ spec: specFor, player: players[name], seeds: SEEDS });

test('herding from behind and guarding the flock wins', () => {
    const { won, runs } = trialsOf('guard');
    expect(won).toBeGreaterThanOrEqual(8);
    for (const { result, end } of runs) {
        const { penned, eaten } = end.counters;
        if (result !== 'won') continue;
        expect(penned + eaten).toBe(SHEEP);
        expect(eaten).toBeLessThan(MOST_EATEN);
    }
});

test('running at sheep, or forgetting the wolves, does not', () => {
    expect(trialsOf('idle').won).toBe(0);
    expect(trialsOf('chaser').won).toBe(0);
    expect(trialsOf('herder').won).toBeLessThanOrEqual(SEEDS / 2);
});

test('later levels are harder, and can still be won', () => {
    const inLevel = (level: number, name: keyof typeof players) =>
        runTrials({
            spec: (seed) => specFor(seed, level),
            player: players[name],
            seeds: SEEDS,
        }).won;
    expect(inLevel(10, 'guard')).toBeGreaterThanOrEqual(3);
    expect(inLevel(10, 'herder')).toBeLessThanOrEqual(1);
});

test('a bark turns a wolf back that the dog is too far from to touch', () => {
    /** How far the first wolf gets from the dog in a second and a half. */
    const away = (barks: boolean) => {
        const gaps: number[] = [];
        playOut(
            specFor(1),
            (now, order) => {
                const [dog] = now.entities.filter(({ kind }) => kind === 'dog');
                const [wolf] = now.entities.filter(
                    ({ kind }) => kind === 'wolf',
                );
                if (barks && now.tick === 184)
                    order({ command: 'bark', target: dog.id });
                if (wolf)
                    gaps.push(
                        Math.hypot(wolf.at.x - dog.at.x, wolf.at.y - dog.at.y),
                    );
                return { x: 7, y: 21 };
            },
            196,
        );
        return gaps[gaps.length - 1] - gaps[0];
    };
    expect(away(false)).toBeLessThan(-0.5);
    expect(away(true)).toBeGreaterThan(0);
});
