import { countOf } from '../../src/gamespec/tally';
import { playOut, runTrials } from '../../src/gamespec/trials';
import { players, specFor } from './bot';
import { pond } from './spec';

const SEEDS = 8;
const winsOf = (name: keyof typeof players) =>
    runTrials({ spec: specFor, player: players[name], seeds: SEEDS });

test('a pond left alone dies out, and one that is looked after lives', () => {
    const idle = winsOf('idle');
    expect(idle.won).toBeLessThanOrEqual(1);
    // Not at once: there is time to see it coming.
    expect(idle.ticks).toBeGreaterThan(1000);
    expect(winsOf('keeper').won).toBeGreaterThanOrEqual(5);
});

test('feeding or catching without looking is not enough', () => {
    expect(winsOf('feeder').won).toBeLessThanOrEqual(1);
    expect(winsOf('catcher').won).toBeLessThanOrEqual(1);
});

test('numbers rise and fall by themselves', () => {
    const algae: number[] = [];
    playOut(specFor(1), (now) => {
        algae.push(countOf(pond, now, 'green'));
        return undefined;
    });
    const most = algae.indexOf(Math.max(...algae));
    expect(algae[most]).toBeGreaterThan(2 * algae[0]);
    expect(Math.min(...algae.slice(0, most))).toBeLessThan(algae[0]);
});

test('food lands at the tap, and the net takes one fish', () => {
    const fish = ({ entities }: { entities: readonly { kind: string }[] }) =>
        entities.filter(({ kind }) => /minnow|pike/i.test(kind)).length;
    const at = { x: 4, y: 11 };
    const { end } = playOut(
        specFor(2),
        (now, order) => {
            const [hand] = now.entities.filter(({ kind }) => kind === 'hand');
            const [pike] = now.entities.filter(({ kind }) => kind === 'pike');
            if (now.tick === 0) order({ command: 'feed', target: hand.id });
            if (now.tick === 1) {
                const [flake] = now.entities.filter(
                    ({ kind }) => kind === 'flake',
                );
                expect(flake.at).toEqual(at);
                expect(now.counters.food).toBe(3);
                order({ command: 'net', target: pike.id });
            }
            return at;
        },
        2,
    );
    expect(end.counters).toMatchObject({ nets: 1, caught: 1 });
    expect(fish(end)).toBe(8);
});
