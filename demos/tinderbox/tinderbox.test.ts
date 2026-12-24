import {
    type GameSnapshot,
    createSimulation,
} from '../../src/gamespec/simulation';
import { chooseTarget } from './bot';
import { discoveries } from './discoveries';
import {
    PICKUPS,
    type Power,
    TIME_LIMIT,
    allPowers,
    powers,
    room,
} from './game';

const TRIALS = 6;

/** Plays one run with a slightly different path per trial. */
function play(chosen: readonly Power[], trial: number, powerUps = false) {
    const lean = {
        x: Math.cos(trial * 2.4) * (trial % 5),
        y: Math.sin(trial * 2.4) * (trial % 6),
    };
    const sim = createSimulation(room(chosen, powerUps));
    const states: GameSnapshot[] = [sim.snapshot()];
    let last = states[0];
    while (last.status === 'running') {
        last = sim.step(chooseTarget(last, lean));
        states.push(last);
    }
    return states;
}

// Without power-ups, so each run shows what its own powers do.
const runs = new Map(
    (
        [
            [],
            ['oil'],
            ['ember'],
            ['oil', 'ember'],
            ['ember', 'frost'],
            ['fox'],
            ['fireball'],
            ['oil', 'fox', 'fireball'],
            allPowers,
        ] as Power[][]
    ).map((chosen) => [
        chosen.join('+'),
        Array.from({ length: TRIALS }, (_, trial) => play(chosen, trial)),
    ]),
);
runs.set(
    'power-ups',
    Array.from({ length: TRIALS }, (_, trial) => play(['fox'], trial, true)),
);
const of = (key: string) => runs.get(key) ?? [];

const found = (key: string) =>
    discoveries
        .filter(({ seen }) =>
            of(key).some((states) =>
                states.some((state, i) => i > 0 && seen(states[i - 1], state)),
            ),
        )
        .map(({ id }) => id);

/** Ticks in which some beetle was on fire, over all trials. */
const beetleFire = (key: string) =>
    of(key)
        .flat()
        .filter(({ entities }) =>
            entities.some(
                ({ kind, statuses }) =>
                    kind === 'beetle' && statuses?.includes('burning'),
            ),
        ).length;

describe('nothing is written for a pair', () => {
    const spec = room(allPowers);

    test('exactly one rule starts a fire, and it names only tags', () => {
        const rules = [...spec.contacts, ...(spec.proximity ?? [])].filter(
            (rule) => JSON.stringify(rule).includes('"burning"'),
        );
        expect(rules).toHaveLength(1);
        expect(rules[0]).toMatchObject({ first: 'hot', second: 'flammable' });
    });

    test('beetles are not flammable, and no power mentions an enemy', () => {
        const beetle = spec.kinds.find(({ id }) => id === 'beetle');
        expect(beetle?.tags).not.toContain('flammable');
        for (const power of Object.values(powers))
            expect(JSON.stringify(power)).not.toMatch(
                /"(slime|slimelet|moth|beetle)"/,
            );
    });

    test('powers add up without affecting each other', () => {
        const size = (chosen: readonly Power[]) =>
            JSON.stringify(room(chosen)).length;
        const added = allPowers.map((power) => size([power]) - size([]));
        // Commas between list items are the only text two powers share.
        const together = size(allPowers) - size([]);
        const sum = added.reduce((a, b) => a + b, 0);
        expect(Math.abs(together - sum)).toBeLessThanOrEqual(allPowers.length);
    });
});

describe('combinations appear anyway', () => {
    test('every combination on the page turns up in play', () => {
        const all = new Set([...runs.keys()].flatMap(found));
        expect([...all].sort()).toEqual(discoveries.map(({ id }) => id).sort());
    });

    test('without powers, only fire that was already in the room spreads', () => {
        expect(found('')).not.toContain('beetle');
        expect(found('')).not.toContain('blast');
        expect(found('')).not.toContain('frost');
    });

    test('the fox, its enemies and the equipment meet through tags alone', () => {
        const alone = found('fox');
        expect(alone).toContain('decoy');
        expect(alone).not.toContain('foxfire');
        expect(found('oil+fox+fireball')).toEqual(
            expect.arrayContaining(['beetle', 'decoy', 'foxfire']),
        );
        expect(found('fireball')).toContain('lure');
    });

    test('anyone can take a power-up, and it wears off', () => {
        expect(found('power-ups')).toEqual(
            expect.arrayContaining(['stolen', 'foxpower']),
        );
        const holders = (status: string) =>
            of('power-ups')
                .flat()
                .flatMap(({ entities }) =>
                    entities.filter((e) => e.statuses?.includes(status)),
                );
        for (const status of ['flaming', 'frosty', 'rapid', 'spitting'])
            expect(holders(status).length).toBeGreaterThan(0);
        // A bell scares enemies and nobody else.
        const scared = holders('scared').map(({ kind }) => kind);
        expect(scared.length).toBeGreaterThan(0);
        expect(scared).not.toContain('hero');
        expect(scared).not.toContain('fox');
        const spec = room([]);
        for (const kind of PICKUPS)
            expect(spec.spawns.some((spawn) => spawn.kind === kind)).toBe(true);
        expect(JSON.stringify(room([], false).spawns)).not.toMatch(
            new RegExp(PICKUPS.join('|')),
        );
    });

    test('a lost fox comes back', () => {
        const ids = new Set(
            of('fox')[0].flatMap(({ entities }) =>
                entities.filter(({ kind }) => kind === 'fox').map((e) => e.id),
            ),
        );
        expect(ids.size).toBeGreaterThan(1);
    });

    test('oil and embers burn beetles more than both do separately', () => {
        const apart = beetleFire('oil') + beetleFire('ember');
        expect(beetleFire('oil+ember')).toBeGreaterThan(apart * 1.5);
    });
});

describe('the room holds up', () => {
    test('replaying a run gives the same run', () => {
        expect(play(allPowers, 1)).toEqual(of(allPowers.join('+'))[1]);
    });

    test('every run ends in time and stays under the entity limit', () => {
        for (const states of [...runs.values()].flat()) {
            expect(states[states.length - 1].tick).toBeLessThanOrEqual(
                TIME_LIMIT,
            );
            const most = Math.max(...states.map((s) => s.entities.length));
            expect(most).toBeLessThan(160);
        }
    });

    test('standing still loses', () => {
        const sim = createSimulation(room(['oil', 'ember']));
        let last = sim.snapshot();
        while (last.status === 'running') last = sim.step();
        expect(last.status).toBe('lost');
    });
});
