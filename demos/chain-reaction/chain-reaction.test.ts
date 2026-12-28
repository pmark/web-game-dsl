import { randomFrom } from '../../src/gamespec/random';
import { playOut } from '../../src/gamespec/trials';
import type { Player } from '../../src/gamespec/trials';
import { patient } from './bot';
import { FUSE, LEVELS, type Level, levelOf, rules } from './spec';

/** Lights one fire at a place and tick, and keeps asking for more. */
const tapping =
    (tick: number, at: { x: number; y: number }): Player =>
    (now, order) => {
        const finger = now.entities.find(({ kind }) => kind === 'finger');
        if (finger && now.tick >= tick)
            order({ command: 'light', target: finger.id });
        return at;
    };

const play = (level: Level, player: Player) =>
    playOut(rules(level), player, FUSE * 4);

/** Everything on board, with the two small ones inside each slime. */
const total = ({ cargo }: Level) =>
    Object.values(cargo).reduce((sum, count) => sum + count, 0) +
    (cargo.slime ?? 0) * 2;

describe('Chain Reaction', () => {
    it('can be won on every written level by waiting for a crowd', () => {
        for (const level of LEVELS)
            expect([level.seed, play(level, patient()).result]).toEqual([
                level.seed,
                'won',
            ]);
    });

    it('can be won on the levels after those', () => {
        for (let n = LEVELS.length + 1; n <= LEVELS.length + 20; n++) {
            const level = levelOf(n);
            const random = randomFrom(n, 'taps');
            let best = 0;
            for (let i = 0; i < 150 && best < level.goal; i++) {
                const at = {
                    x: 1 + random.next() * 16,
                    y: 1 + random.next() * 22,
                };
                const tick = 6 + Math.floor(random.next() * (FUSE - 12));
                const { end } = play(level, tapping(tick, at));
                best = Math.max(best, end.counters.chain);
            }
            expect([n, best >= level.goal]).toEqual([n, true]);
        }
    });

    it('gives one tap a level, however often you ask', () => {
        const level = levelOf(1);
        // The corner is empty, so this fire burns out alone.
        const { result, end } = play(
            { ...level, cargo: { keg: 0 } },
            tapping(6, { x: 1, y: 1 }),
        );
        expect(result).toBe('lost');
        expect(end.counters).toMatchObject({ taps: 0, chain: 0 });
        expect(end.tick).toBeLessThan(40);
    });

    it('counts each thing once and pays more for each one in the chain', () => {
        const level = levelOf(10);
        const { end } = play({ ...level, goal: 1 }, patient());
        const { chain, score } = end.counters;
        expect(chain).toBeGreaterThan(5);
        expect(chain).toBeLessThanOrEqual(total(level));
        expect(score).toBe((10 * chain * (chain + 1)) / 2);
    });

    it('lets the chain burn out before it says you won', () => {
        const { result, end } = play({ ...levelOf(1), goal: 1 }, patient());
        expect(result).toBe('won');
        const alight = ['fire', 'puff', 'blaze', 'pull', 'spark', 'hop'];
        expect(
            end.entities.filter(({ kind }) => alight.includes(kind)),
        ).toEqual([]);
    });

    it('is lost when the fuse runs out without a tap', () => {
        const { result, end } = play(levelOf(1), () => undefined);
        expect(result).toBe('lost');
        expect(end.tick).toBeGreaterThanOrEqual(FUSE);
        expect(end.tick).toBeLessThan(FUSE + 5);
        expect(end.counters.fuse).toBe(0);
    });
});
