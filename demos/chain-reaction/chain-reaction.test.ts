import { randomFrom } from '../../src/gamespec/random';
import { playOut } from '../../src/gamespec/trials';
import type { Player } from '../../src/gamespec/trials';
import { patient } from './bot';
import { FUSE, LEVELS, type Level, lesson, levelOf, rules } from './spec';

/** Lights one fire at a place and tick, and keeps asking for more. */
const tapping =
    (tick: number, at: { x: number; y: number }): Player =>
    (now, order) => {
        const held = now.entities.find(({ kind }) =>
            ['match', 'burnt'].includes(kind),
        );
        if (held && now.tick >= tick)
            order({ command: 'light', target: held.id });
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
        expect(end.counters).toMatchObject({ chain: 0 });
        expect(end.tick).toBeLessThan(40);
    });

    it('answers every tap after the first with smoke, and changes nothing', () => {
        const once: Player = (now, order) => {
            const match = now.entities.find(({ kind }) => kind === 'match');
            if (match && now.tick === 6)
                order({ command: 'light', target: match.id });
            return now.tick < 7 ? { x: 9, y: 9 } : undefined;
        };
        let smoke = 0;
        const eager: Player = (now, order, can) => {
            const held = now.entities.find(({ kind }) => kind === 'burnt');
            smoke += now.entities.filter(({ kind }) => kind === 'smoke').length;
            if (!held) return once(now, order, can);
            order({ command: 'light', target: held.id });
            return { x: 1 + (now.tick % 16), y: 20 };
        };
        const calm = play(levelOf(1), once);
        const busy = play(levelOf(1), eager);
        expect(busy.end.counters).toEqual(calm.end.counters);
        expect(busy.end.tick).toBe(calm.end.tick);
        expect(smoke).toBeGreaterThan(5);
    });

    it('teaches with a first level that a tap in most places wins', () => {
        let won = 0;
        for (let i = 0; i < 100; i++) {
            const at = {
                x: 1 + (i % 10) * 1.75,
                y: 1 + Math.floor(i / 10) * 2.4,
            };
            const { result } = playOut(lesson(), tapping(6, at), FUSE * 4);
            if (result === 'won') won++;
        }
        expect(won).toBeGreaterThan(75);
        const shown = playOut(lesson(), patient(), FUSE * 4);
        expect(shown.result).toBe('won');
        expect(shown.ticks).toBeLessThan(90);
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
