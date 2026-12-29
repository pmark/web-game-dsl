import { randomFrom } from '../../src/gamespec/random';
import { checkSounds } from '../../src/gamespec/sound';
import { checkSprites } from '../../src/gamespec/sprites';
import { playOut } from '../../src/gamespec/trials';
import type { Player } from '../../src/gamespec/trials';
import { sound, sprites } from './art';
import { game } from './game';
import { LEVELS, judge, recipes, seaAt } from './levels';
import { picks } from './picks';
import { careless, patient } from './players';
import { SECOND, type Sea, type Thing, rules } from './spec';

const NUMBERS = Array.from({ length: LEVELS }, (_, i) => i + 1);
const FUSE = 20 * SECOND;

/** Lights the match at a place and tick, and keeps asking for more. */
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
const once =
    (tick: number, at: { x: number; y: number }): Player =>
    (now, order) => {
        const match = now.entities.find(({ kind }) => kind === 'match');
        if (match && now.tick === tick)
            order({ command: 'light', target: match.id });
        return now.tick <= tick ? at : undefined;
    };

const play = (sea: Sea, player: Player) => playOut(rules(sea), player, 1000);
/** Quiet water with only these in a row, each near enough to the next. */
const row = (kinds: Thing[], more: Partial<Sea> = {}): Sea => ({
    goal: kinds.length,
    gold: false,
    matches: 1,
    fuse: 20,
    water: 0,
    things: kinds.map((kind, i) => ({ kind, at: { x: 3 + i * 2, y: 12 } })),
    ...more,
});
const FIRST = { x: 3, y: 12 };

describe('the hundred levels', () => {
    it('are each their own, with a name, and the same every time', () => {
        expect(LEVELS).toBe(100);
        expect(new Set(recipes.map(({ name }) => name)).size).toBe(LEVELS);
        const mixes = recipes.map(({ parts, twists }) =>
            [[...parts].sort(), [...twists].sort()].join('|'),
        );
        expect(new Set(mixes).size).toBe(LEVELS);
        expect(NUMBERS.map(seaAt)).toEqual(NUMBERS.map(seaAt));
        expect(game.next?.(LEVELS)).toBeDefined();
        expect(game.next?.(LEVELS + 1)).toBeUndefined();
        expect(game.called?.(1)).toBe('One Match');
    });

    it('can all be won by waiting for the right moment', () => {
        const lost = NUMBERS.filter(
            (level) =>
                ![1.5, 1.2, 0.9].some(
                    (wants) =>
                        play(seaAt(level), patient(0, wants)).result === 'won',
                ),
        );
        expect(lost).toEqual([]);
    });

    it('are as hard as when they were picked, and get harder', () => {
        expect(picks.length).toBe(LEVELS);
        expect(
            NUMBERS.filter((level) => level % 9 === 1).filter(
                (level) =>
                    Math.abs(
                        (judge(seaAt(level))?.ease ?? 0) -
                            picks[level - 1].ease,
                    ) > 0.01,
            ),
        ).toEqual([]);
        const chapters = NUMBERS.filter((level) => level % 10 === 0).map(
            (last) =>
                picks
                    .slice(last - 10, last)
                    .reduce((sum, { ease }) => sum + ease / 10, 0),
        );
        chapters.reduce((before, now) => {
            expect(now).toBeLessThan(before);
            return now;
        });
        expect(chapters[9]).toBeLessThan(0.3);
    });

    it('are hardly ever won by tapping anywhere', () => {
        let won = 0;
        for (const level of NUMBERS.slice(50))
            for (let seed = 1; seed <= 4; seed++)
                if (play(seaAt(level), careless(seed)).result === 'won') won++;
        expect(won / 200).toBeLessThan(0.15);
    });

    it('show and sound every thing there is', () => {
        for (const level of [2, 100]) {
            checkSprites(rules(seaAt(level)), sprites);
            checkSounds(rules(seaAt(level)), sound);
        }
    });

    it('teach with a first level that a tap in most places wins', () => {
        let won = 0;
        for (let i = 0; i < 100; i++) {
            const at = {
                x: 1 + (i % 10) * 1.75,
                y: 1 + Math.floor(i / 10) * 2.4,
            };
            if (play(seaAt(1), tapping(6, at)).result === 'won') won++;
        }
        expect(won).toBeGreaterThan(75);
        expect(play(seaAt(1), patient()).result).toBe('won');
    });
});

describe('the match', () => {
    it('is one a level, and later taps get smoke and change nothing', () => {
        let smoke = 0;
        const random = randomFrom(1, 'eager');
        const calm = play(seaAt(2), once(6, { x: 9, y: 9 }));
        const busy = play(seaAt(2), (now, order, can) => {
            const burnt = now.entities.find(({ kind }) => kind === 'burnt');
            smoke += now.entities.filter(({ kind }) => kind === 'smoke').length;
            if (!burnt) return once(6, { x: 9, y: 9 })(now, order, can);
            order({ command: 'light', target: burnt.id });
            return { x: 1 + random.next() * 16, y: 20 };
        });
        expect(busy.end.counters).toEqual(calm.end.counters);
        expect(busy.end.tick).toBe(calm.end.tick);
        expect(smoke).toBeGreaterThan(5);
    });

    it('has a second one on some levels', () => {
        const far = row(['keg', 'keg'], {
            matches: 2,
            things: [
                { kind: 'keg', at: { x: 3, y: 12 } },
                { kind: 'keg', at: { x: 15, y: 12 } },
            ],
        });
        const both: Player = (now, order) => {
            const next = now.entities.find(({ kind }) => kind === 'keg');
            const held = now.entities.find(({ kind }) => /^match/.test(kind));
            if (held && now.state === 'aim' && now.tick > 5)
                order({ command: 'light', target: held.id });
            return next?.at;
        };
        expect(play(far, both).result).toBe('won');
        expect(play({ ...far, matches: 1 }, both).result).toBe('lost');
    });

    it('is no use when the fuse runs out first', () => {
        const { result, end } = play(seaAt(2), () => undefined);
        expect(result).toBe('lost');
        expect(end.tick).toBeGreaterThanOrEqual(FUSE);
        expect(end.tick).toBeLessThan(FUSE + 5);
    });
});

describe('what drifts', () => {
    it('counts once each and pays more for each one in the chain', () => {
        const { result, end } = play(
            row(['keg', 'keg', 'keg', 'keg'], { goal: 1 }),
            once(6, FIRST),
        );
        expect(result).toBe('won');
        // It burned out before the level was over.
        expect(end.counters).toMatchObject({ chain: 4, score: 100 });
        expect(end.entities.some(({ kind }) => kind === 'fire')).toBe(false);
    });

    it('stays unlit under the rain', () => {
        const kegs = row(['keg', 'keg', 'keg', 'keg']);
        const cloud = { kind: 'cloud', at: { x: 9, y: 12 } } as const;
        const wet = { ...kegs, things: [...kegs.things, cloud] };
        expect(play(kegs, once(6, FIRST)).end.counters.done).toBe(4);
        // The keg at 7 and the one at 9 are under it.
        expect(play(wet, once(6, FIRST)).end.counters.done).toBe(2);
    });

    it('must not scorch a duck, however long the chain', () => {
        const sea = row(['keg', 'keg', 'duck'], { goal: 1 });
        const { result, end } = play(sea, once(6, FIRST));
        expect(result).toBe('lost');
        expect(end.counters).toMatchObject({ done: 2, scorched: 1 });
    });

    it('counts only gold where there is gold to get', () => {
        const sea = row(['keg', 'keg', 'gold'], { goal: 1, gold: true });
        expect(play(sea, once(6, FIRST)).end.counters).toMatchObject({
            chain: 3,
            done: 1,
        });
        expect(
            play({ ...sea, things: sea.things.slice(0, 2) }, once(6, FIRST))
                .result,
        ).toBe('lost');
    });

    it('goes off far above where a rocket started', () => {
        const at = (x: number, y: number) => ({ x, y });
        const sea = row([], {
            goal: 2,
            things: [
                { kind: 'rocket', at: at(9, 18) },
                { kind: 'keg', at: at(9, 10) },
            ],
        });
        expect(play(sea, once(6, at(9, 18))).result).toBe('won');
        const [low, high] = sea.things;
        const kegs: Sea = { ...sea, things: [{ ...low, kind: 'keg' }, high] };
        expect(play(kegs, once(6, at(9, 18))).end.counters.done).toBe(1);
    });

    it('is out of reach while it dives', () => {
        const sea = row(['diver']);
        expect(play(sea, once(12, FIRST)).result).toBe('won');
        expect(play(sea, once(45, FIRST)).result).toBe('lost');
        expect(play(sea, once(75, FIRST)).result).toBe('won');
        // Lit just as it goes under, it goes out and comes up again.
        for (let tick = 34; tick < 45; tick++) {
            const { result, end } = play(sea, once(tick, FIRST));
            const kept = end.entities.some(({ kind }) =>
                ['diver', 'sunk'].includes(kind),
            );
            expect([tick, kept]).toEqual([tick, result === 'lost']);
        }
    });
});
