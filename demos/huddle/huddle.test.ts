import {
    type GameSnapshot,
    createSimulation,
} from '../../src/gamespec/simulation';
import type { Point } from '../../src/gamespec/spec';
import { huddle } from './game';

const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8];
const gap = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

type Player = (snapshot: GameSnapshot) => Point | undefined;

/** Shoves the largest pair that match towards each other. */
const matchmaker: Player = ({ entities }) => {
    const spoon = entities.find(({ kind }) => kind === 'spoon');
    if (!spoon) return undefined;
    let best: Point | undefined;
    let most = Number.NEGATIVE_INFINITY;
    for (const one of entities)
        for (const two of entities) {
            if (one === two || one.kind !== two.kind) continue;
            const size = Number(one.kind.replace('size', ''));
            const apart = gap(one.at, two.at);
            if (!size || size > 5 || apart === 0) continue;
            // Behind `one`, seen from `two`, and a little into it.
            const reach = 0.6 / apart;
            const behind = {
                x: one.at.x + (one.at.x - two.at.x) * reach,
                y: one.at.y + (one.at.y - two.at.y) * reach,
            };
            const worth = size * 4 - apart - gap(spoon.at, behind) / 2;
            if (worth > most) {
                most = worth;
                best = behind;
            }
        }
    return best;
};

function play(player: Player, seed: number) {
    const sim = createSimulation({ ...huddle, seed });
    let now = sim.snapshot();
    let most = 0;
    while (now.status === 'running') {
        now = sim.step(player(now));
        most = Math.max(most, now.entities.length);
    }
    return { now, most };
}

test.each(SEEDS)(
    'run %i can be won by matching, but not by waiting',
    (seed) => {
        const { now, most } = play(matchmaker, seed);
        expect(now.status).toBe('won');
        expect(now.tick).toBeGreaterThan(360);
        expect(most).toBeLessThan(90);
        expect(play(matchmaker, seed).now).toEqual(now);
        expect(play(() => undefined, seed).now.status).toBe('lost');
    },
);

test('one big merge can set off the next, though no rule says so', () => {
    const chained = SEEDS.some((seed) => {
        const sim = createSimulation({ ...huddle, seed });
        let now = sim.snapshot();
        let pulledAt = Number.NEGATIVE_INFINITY;
        while (now.status === 'running') {
            const { merges } = now.counters;
            now = sim.step(null);
            // Nobody is steering, so only a pull moves sweets together.
            if (now.counters.merges > merges && now.tick - pulledAt <= 3)
                return true;
            if (now.entities.some(({ kind }) => kind === 'gulp'))
                pulledAt = now.tick;
        }
        return false;
    });
    expect(chained).toBe(true);
});
