import { countOf } from '../../src/gamespec/tally';
import { playOut, runTrials } from '../../src/gamespec/trials';
import { players, specFor } from './bot';
import { paintTag } from './spec';

const SEEDS = 7;
const winsOf = (name: keyof typeof players) =>
    runTrials({ spec: specFor, player: players[name], seeds: SEEDS }).won;

test('a captain wins most battles that nobody leads, or a brawler, loses', () => {
    expect(winsOf('idle')).toBeLessThanOrEqual(1);
    expect(winsOf('brawler')).toBeLessThanOrEqual(2);
    expect(winsOf('captain')).toBeGreaterThanOrEqual(4);
});

test('a dot that is beaten changes sides, and none is lost', () => {
    let before: number | undefined;
    let turned = 0;
    playOut(specFor(3), (now) => {
        const dots = countOf(paintTag, now, 'dot');
        const beaten = (now.left ?? []).filter(
            ({ cause, kind }) => cause === 'defeat' && !/Pot/.test(kind),
        );
        turned += beaten.length;
        // Pots only ever add.
        if (before !== undefined) expect(dots).toBeGreaterThanOrEqual(before);
        before = dots;
        return undefined;
    });
    expect(turned).toBeGreaterThan(20);
});

test('raising the flag calls coral dots in', () => {
    const spread = (rallies: boolean) => {
        const { end } = playOut(
            specFor(4),
            (now, order) => {
                const [you] = now.entities.filter(({ kind }) => kind === 'you');
                if (rallies && now.tick === 0)
                    order({ command: 'rally', target: you.id });
                return { x: 9, y: 20 };
            },
            50,
        );
        const [you] = end.entities.filter(({ kind }) => kind === 'you');
        return end.entities.filter(
            ({ kind, at }) =>
                kind === 'coral' &&
                Math.hypot(at.x - you.at.x, at.y - you.at.y) < 3.5,
        ).length;
    };
    expect(spread(true)).toBeGreaterThan(spread(false) + 3);
});
