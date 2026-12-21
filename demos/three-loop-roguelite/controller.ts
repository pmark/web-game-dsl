import type { GameSpec, Point } from '../../src/gamespec/spec.js';
import type { GameSnapshot } from '../../src/gamespec/simulation.js';

export type Choice = 'thrusters' | 'battery';
export type Profile = Readonly<{ batteryReserve: boolean }>;
export type Run = Readonly<{
    profile: Profile;
    phase: 'first' | 'choice' | 'second' | 'won' | 'lost';
    upgrade: Choice | null;
    reserveApplied: boolean;
}>;

export const freshProfile: Profile = { batteryReserve: false };

export function startRun(profile: Profile): Run {
    return {
        profile,
        phase: 'first',
        upgrade: null,
        reserveApplied: profile.batteryReserve,
    };
}

export function choose(run: Run, upgrade: Choice): Run {
    if (run.phase !== 'choice') return run;
    return { ...run, phase: 'second', upgrade };
}

export function observe(run: Run, snapshot: GameSnapshot): Run {
    if (
        snapshot.status === 'running' ||
        (run.phase !== 'first' && run.phase !== 'second')
    )
        return run;
    if (snapshot.status === 'lost') return { ...run, phase: 'lost' };
    if (run.phase === 'first') return { ...run, phase: 'choice' };
    return { ...run, phase: 'won', profile: { batteryReserve: true } };
}

export function encounter(run: Run): GameSpec {
    const second = run.phase === 'second' || run.phase === 'won';
    const speed = second && run.upgrade === 'thrusters' ? 3 : 2;
    const deadline =
        (second ? 22 : 18) +
        (second && run.upgrade === 'battery' ? 6 : 0) +
        (run.reserveApplied ? 4 : 0);
    const cores: Point[] = second
        ? [
              { x: 12, y: 4 },
              { x: 18, y: 12 },
          ]
        : [
              { x: 8, y: 8 },
              { x: 16, y: 8 },
          ];
    return {
        version: 1,
        arena: { width: 22, height: 16 },
        counters: { cores: 0 },
        kinds: [
            { id: 'player', radius: 1, movement: [{ type: 'pointer', speed }] },
            { id: 'core', radius: 0.8 },
        ],
        spawns: [
            { kind: 'player', tick: 0, at: { x: 2, y: 8 } },
            ...cores.map((at) => ({ kind: 'core', tick: 0, at })),
        ],
        contacts: [
            {
                first: 'player',
                second: 'core',
                effects: [
                    { type: 'remove', side: 'second' },
                    { type: 'add', counter: 'cores', amount: 1 },
                ],
            },
        ],
        outcomes: [
            {
                result: 'won',
                when: {
                    type: 'counter',
                    counter: 'cores',
                    comparison: 'at-least',
                    value: 2,
                },
            },
            { result: 'lost', when: { type: 'tick', atLeast: deadline } },
        ],
    };
}
