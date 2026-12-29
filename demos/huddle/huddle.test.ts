import { randomFrom } from '../../src/gamespec/random';
import {
    type GameSnapshot,
    createSimulation,
} from '../../src/gamespec/simulation';
import { playOut } from '../../src/gamespec/trials';
import { players } from './bot';
import { game } from './game';
import { judge } from './judge';
import { picks } from './picks';
import { player } from './player';
import { LEVELS, draft, pondFor, recipes } from './ponds';
import { MOST_ICE, type Pond, rules } from './spec';

const NUMBERS = Array.from({ length: LEVELS }, (_, i) => i + 1);

test('there are a hundred levels, and each is its own', () => {
    expect(LEVELS).toBe(100);
    expect(new Set(recipes.map(({ name }) => name)).size).toBe(LEVELS);
    const ponds = NUMBERS.map(pondFor);
    expect(new Set(ponds.map((pond) => JSON.stringify(pond))).size).toBe(
        LEVELS,
    );
    // The same level is the same pond every time, so it can be learned.
    expect(NUMBERS.map(pondFor)).toEqual(ponds);
    expect(game.next?.(LEVELS)).toBeDefined();
    expect(game.next?.(LEVELS + 1)).toBeUndefined();
});

test('they are as hard as they were when they were chosen, and get harder', () => {
    expect(picks.length).toBe(LEVELS);
    // Judging one takes most of a second, so this looks at some of them.
    const some = [1, 25, 50, 75, 100];
    expect(
        some.filter(
            (level) =>
                judge(pondFor(level), level)?.ease !== picks[level - 1].ease,
        ),
    ).toEqual([]);
    const chapters = Array.from({ length: LEVELS / 10 }, (_, i) =>
        picks
            .slice(10 * i, 10 * i + 10)
            .reduce((sum, { ease }) => sum + ease / 10, 0),
    );
    chapters.reduce((before, now) => {
        expect(now).toBeLessThan(before);
        return now;
    });
});

test('something new comes along every ten levels, alone', () => {
    const known = new Set(['ice', 'melt', 'gold']);
    recipes.forEach(({ parts, twists }, i) => {
        if (i < 10) for (const twist of twists) known.add(twist);
        const fresh = [...parts, ...twists].filter((one) => !known.has(one));
        expect(fresh.length === 0 || i % 10 === 0).toBe(true);
        expect(new Set(fresh).size).toBeLessThan(2);
        for (const one of fresh) known.add(one);
    });
    expect([...known].sort()).toEqual(
        'fire giants gold hole ice imp melt penguin rock rush slick snap tiny wild wind'.split(
            ' ',
        ),
    );
});

test.each([0, 1, 2, 3, 4])(
    'every level can be won, and not by waiting: part %i',
    (part) => {
        for (const level of NUMBERS.filter((n) => n % 5 === part)) {
            const spec = rules(pondFor(level));
            const quick = playOut(spec, player({ skill: 'quick', seed: 1 }));
            expect([level, quick.result]).toEqual([level, 'won']);
            const idle = playOut(spec, players.idle(), 3000);
            expect([level, idle.result]).not.toEqual([level, 'won']);
        }
    },
);

/** A quiet pond with only these on it. */
const quiet = (change: Partial<Pond>): Pond => ({
    seed: 1,
    goal: 'warm',
    needs: 1000,
    every: [0, 0, 0],
    warm: 5000,
    friction: 0.028,
    puffs: [],
    ice: [],
    rocks: [],
    holes: [],
    fires: [],
    penguins: [],
    imps: [],
    ...change,
});
const run = (pond: Pond, ticks: number, to = { x: 9, y: 21 }) => {
    const sim = createSimulation(rules(pond));
    return Array.from({ length: ticks }, () => sim.step(to));
};
const count = ({ entities }: GameSnapshot, kind: string) =>
    entities.filter((one) => one.kind === kind).length;

const at = (x: number, y: number) => ({ x, y });

test('puffs shiver before they freeze, and too much ice loses', () => {
    const states = run(
        quiet({ warm: 20, puffs: [{ size: 1, at: at(4, 4) }] }),
        140,
    );
    expect(count(states[30], 'cold1')).toBe(1);
    expect(count(states[139], 'ice')).toBe(1);
    const ice = Array.from({ length: MOST_ICE - 1 }, (_, i) =>
        at(2 + 2 * i, 3),
    );
    const full = quiet({ warm: 20, ice, puffs: [{ size: 1, at: at(4, 9) }] });
    expect(run(full, 140).at(-1)?.status).toBe('lost');
});

test('holes chill, campfires warm and melt', () => {
    const chilled = quiet({
        holes: [at(5, 5)],
        puffs: [{ size: 2, at: at(5, 5) }],
    });
    expect(count(run(chilled, 5)[4], 'cold2')).toBe(1);
    const camp = quiet({
        goal: 'melt',
        needs: 1,
        warm: 5,
        fires: [at(9, 9)],
        ice: [at(9, 11.2)],
        puffs: [{ size: 3, at: at(6.4, 9) }],
    });
    const states = run(camp, 30);
    expect(states.at(-1)?.status).toBe('won');
});

test('an imp chills a puff, and a knock leaves it dizzy', () => {
    const states = run(
        quiet({ imps: [at(4, 4)], puffs: [{ size: 1, at: at(8, 4) }] }),
        40,
    );
    expect(states.some((now) => count(now, 'cold1') === 1)).toBe(true);
    const knocked = run(
        quiet({ imps: [at(9, 17)], puffs: [{ size: 1, at: at(9, 3) }] }),
        25,
        at(9, 3),
    );
    expect(
        knocked.some(({ entities }) =>
            entities.some(({ statuses }) => statuses?.includes('dizzy')),
        ),
    ).toBe(true);
});

test('wind blows everyone its way, after a whistle', () => {
    const states = run(
        quiet({
            wind: { way: 'right', every: 30 },
            puffs: [{ size: 1, at: at(3, 9) }],
        }),
        110,
    );
    const x = (now: GameSnapshot) =>
        now.entities.find(({ kind }) => kind === 'puff1')?.at.x ?? 0;
    expect(count(states[40], 'whistle_right')).toBe(1);
    expect(x(states[50])).toBeCloseTo(3);
    expect(x(states[109])).toBeGreaterThan(5);
});

test('a rainbow puff huddles with any color, and gold is what some levels want', () => {
    const sim = createSimulation({
        ...rules(
            quiet({
                goal: 'gold',
                needs: 1,
                puffs: [{ size: 4, at: at(9, 9) }],
            }),
        ),
    });
    expect(sim.step().status).toBe('running');
    const spec = rules(
        quiet({ goal: 'gold', needs: 1, puffs: [{ size: 4, at: at(9, 9) }] }),
    );
    const both = createSimulation({
        ...spec,
        spawns: [...spec.spawns, { kind: 'wild', tick: 0, at: at(9, 11) }],
    });
    for (let i = 0; i < 3; i++) both.step();
    expect(both.snapshot().status).toBe('won');
});

test('a chain pays more, and ends by itself', () => {
    const sim = createSimulation(rules(pondFor(1)));
    const play = players.matchmaker();
    let longest = 0;
    let before = sim.snapshot();
    while (before.status === 'running') {
        const after = sim.step(play(before, sim.order, sim.can));
        const { chain, done } = after.counters;
        longest = Math.max(longest, chain);
        expect(chain).toBe(count(after, 'beat'));
        if (done > before.counters.done)
            expect(done - before.counters.done).toBeGreaterThanOrEqual(chain);
        before = after;
    }
    expect(longest).toBeGreaterThan(2);
});

test('nothing starts on top of anything else, and no hole lies in the warmth of a fire', () => {
    const touching: string[] = [];
    for (const level of NUMBERS)
        for (let n = 0; n < 4; n++) {
            const pond = draft(level, randomFrom(n, 'test', level));
            const { entities } = createSimulation(rules(pond)).snapshot();
            const things = entities.filter(({ kind }) =>
                /^(puff.|ice|rock|fire|hole|penguin.|imp|shovel)$/.test(kind),
            );
            for (const [i, a] of things.entries())
                for (const b of things.slice(i + 1)) {
                    const far = Math.hypot(a.at.x - b.at.x, a.at.y - b.at.y);
                    const pair = [a.kind, b.kind].sort().join();
                    const least =
                        pair === 'fire,hole' ? 5 : a.radius + b.radius;
                    if (far < least) touching.push(`${level}: ${pair}`);
                }
        }
    expect(touching).toEqual([]);
});

test('a block that two fires melt at once counts once', () => {
    const states = run(
        quiet({
            goal: 'melt',
            needs: 2,
            fires: [at(7, 9), at(11, 9)],
            ice: [at(9, 9)],
        }),
        10,
    );
    expect(states[9].counters.done).toBe(1);
    expect(count(states[9], 'puff1')).toBe(1);
});

test('a puff between an imp and a fire does not flicker', () => {
    const states = run(
        quiet({
            fires: [at(9, 9)],
            imps: [at(12.6, 9)],
            puffs: [{ size: 1, at: at(11.2, 9) }],
        }),
        60,
    );
    const changes = states.filter(
        (now, i) => i && count(now, 'cold1') !== count(states[i - 1], 'cold1'),
    );
    expect(changes.length).toBeLessThan(4);
});
