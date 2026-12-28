import type { GameSpec } from '../gamespec/spec';
import {
    type TallyItem,
    checkTally,
    countOf,
    readTally,
} from '../gamespec/tally';
import { playOut, runTrials } from '../gamespec/trials';

/** A hero must reach a gem before the time runs out. */
const race = (limit: number): GameSpec => ({
    version: 1,
    arena: { width: 20, height: 10 },
    counters: { gems: 0 },
    statuses: [{ id: 'burning', duration: 5, tags: ['hot'] }],
    kinds: [
        {
            id: 'hero',
            radius: 0.5,
            tags: ['friend'],
            movement: [{ type: 'pointer', speed: 1 }],
        },
        { id: 'gem', radius: 0.5 },
    ],
    spawns: [
        { kind: 'hero', tick: 0, at: { x: 2, y: 5 } },
        { kind: 'gem', tick: 0, at: { x: 12, y: 5 } },
    ],
    contacts: [
        {
            first: 'hero',
            second: 'gem',
            effects: [
                { type: 'remove', side: 'second' },
                { type: 'add', counter: 'gems', amount: 1 },
            ],
        },
    ],
    commands: [
        {
            id: 'ignite',
            target: 'friend',
            effects: [{ type: 'apply', side: 'first', status: 'burning' }],
        },
    ],
    outcomes: [
        {
            result: 'won',
            when: {
                type: 'counter',
                counter: 'gems',
                comparison: 'at-least',
                value: 1,
            },
        },
        { result: 'lost', when: { type: 'tick', atLeast: limit } },
    ],
});
const runner = () => () => ({ x: 12, y: 5 });

describe('trials', () => {
    test('counts wins, losses and runs that never end', () => {
        const trials = runTrials({
            // The seed stands for the time limit here.
            spec: race,
            player: runner,
            seeds: [3, 50, 60],
        });
        expect(trials).toMatchObject({ won: 2, lost: 1, stuck: 0, ticks: 9 });
        expect(trials.runs.map(({ result }) => result)).toEqual([
            'lost',
            'won',
            'won',
        ]);
        const idle = runTrials({
            spec: () => race(1000),
            player: () => () => undefined,
            seeds: 2,
            most: 40,
        });
        expect(idle).toMatchObject({ won: 0, lost: 0, stuck: 2, ticks: 40 });
    });

    test('gives each run a new player, which can give orders', () => {
        let made = 0;
        const { runs } = runTrials({
            spec: () => race(20),
            player: () => {
                made++;
                let asked = false;
                return (now, order, can) => {
                    const ignite = {
                        command: 'ignite',
                        target: now.entities[0].id,
                    };
                    expect(can(ignite)).toBe(true);
                    if (!asked) order(ignite);
                    asked = true;
                    return undefined;
                };
            },
            seeds: 3,
            most: 2,
        });
        expect(made).toBe(3);
        for (const { end } of runs)
            expect(end.entities[0].statuses).toEqual(['burning']);
    });
});

describe('tally', () => {
    const spec = race(100);
    const items: TallyItem[] = [
        { label: 'Friends', of: 'friend', low: 1 },
        { label: 'Hot', of: 'hot', high: 1 },
        { label: 'Gems', counter: 'gems', goal: 1 },
        { label: 'Left', until: 1000 },
    ];

    test('counts kinds, tags, tags from statuses, counters and time', () => {
        const { end } = playOut(
            spec,
            (now, order) => {
                order({ command: 'ignite', target: now.entities[0].id });
                return undefined;
            },
            3,
        );
        expect(countOf(spec, end, 'gem')).toBe(1);
        const read = readTally(spec, items, end);
        expect(read.map(({ text }) => text)).toEqual([
            '1',
            '1',
            '0 / 1',
            '1:24',
        ]);
        expect(read.map(({ warns }) => warns)).toEqual([
            true,
            true,
            false,
            false,
        ]);
    });

    test('a goal can be a counter, for levels that ask for more', () => {
        const spec = { ...race(5), counters: { gems: 0, need: 7 } };
        const items = [{ label: 'Gems', counter: 'gems', goal: 'need' }];
        const { end } = playOut(spec, () => undefined);
        expect(readTally(spec, items, end)[0].text).toBe('0 / 7');
        expect(() =>
            checkTally(spec, [{ ...items[0], goal: 'needs' }]),
        ).toThrow('tally[0]: expected a counter of the game, but got "needs"');
    });

    test('refuses what the game does not have', () => {
        expect(() => checkTally(spec, items)).not.toThrow();
        const wrong = (item: TallyItem) => () => checkTally(spec, [item]);
        expect(wrong({ label: 'X', of: 'dragon' })).toThrow(
            /tally\[0\].*dragon/,
        );
        expect(wrong({ label: 'X', counter: 'gold' })).toThrow(/gold/);
        expect(wrong({ label: 'X' })).toThrow(/exactly one/);
        expect(wrong({ label: 'X', of: 'gem', until: 3 })).toThrow(
            /exactly one/,
        );
    });
});
