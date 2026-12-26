import { createSimulation } from '../gamespec/simulation';
import {
    type Emitter,
    type GameSpec,
    type Spawn,
    parseGameSpec,
} from '../gamespec/spec';

/** A shooter in the middle that moves by `velocity`, and rocks around it. */
function world(
    emitter: Omit<Emitter, 'kind' | 'cooldown'>,
    rocks: readonly (readonly [number, number])[],
    velocity: Spawn['velocity'] = undefined,
): GameSpec {
    return {
        version: 1,
        arena: { width: 60, height: 60 },
        counters: {},
        kinds: [
            {
                id: 'gun',
                radius: 1,
                emitter: { kind: 'shot', cooldown: 1, ...emitter },
            },
            { id: 'rock', radius: 1 },
            { id: 'shot', radius: 0.2, lifetime: 9 },
        ],
        spawns: [
            { kind: 'gun', tick: 0, at: { x: 30, y: 30 }, velocity },
            ...rocks.map(([x, y]) => ({
                kind: 'rock',
                tick: 0,
                at: { x: 30 + x, y: 30 + y },
            })),
        ],
        contacts: [],
        outcomes: [{ result: 'won', when: { type: 'tick', atLeast: 99 } }],
    };
}
/** Which way the first shot goes, in degrees, if there is one in three ticks. */
function shot(spec: GameSpec) {
    const sim = createSimulation(spec);
    const seen = new Map<number, { x: number; y: number }>();
    for (let i = 0; i < 4; i++)
        for (const { id, kind, at } of sim.step().entities) {
            const was = seen.get(id);
            if (kind === 'shot' && was)
                return (Math.atan2(at.y - was.y, at.x - was.x) * 180) / Math.PI;
            seen.set(id, at);
        }
    return undefined;
}
const aim = (within?: number) => ({
    aim: { target: 'rock', range: 15, speed: 1, ...(within && { within }) },
});
const slow = { left: { x: -0.01, y: 0 }, up: { x: 0, y: -0.01 } };

describe('within, for a shooter that only shoots ahead', () => {
    test('it shoots at what is ahead of the way it moves', () => {
        expect(shot(world(aim(30), [[-10, 0]], slow.left))).toBeCloseTo(180, 0);
        expect(shot(world(aim(30), [[0, -10]], slow.up))).toBeCloseTo(-90, 0);
    });

    test('it holds its fire for what is beside or behind it', () => {
        expect(shot(world(aim(30), [[10, 0]], slow.left))).toBeUndefined();
        expect(shot(world(aim(30), [[0, 10]], slow.left))).toBeUndefined();
        // Without a cone it shoots all around.
        expect(shot(world(aim(), [[10, 0]], slow.left))).toBeCloseTo(0, 0);
    });

    test('it passes over what is nearer but not ahead', () => {
        const rocks = [
            [4, 0],
            [-12, 0],
        ] as const;
        expect(shot(world(aim(30), rocks, slow.left))).toBeCloseTo(180, 0);
    });

    test('it faces right until it moves, and across the seam of a half turn', () => {
        expect(shot(world(aim(30), [[10, 0]]))).toBeCloseTo(0, 0);
        expect(shot(world(aim(30), [[-10, 0]]))).toBeUndefined();
        // 170 degrees one way, facing 170 the other way.
        const near = world(aim(30), [[-9.85, 1.74]], {
            x: -0.0985,
            y: -0.0174,
        });
        expect(shot(near)).toBeCloseTo(170, -1);
    });

    test('the edge of something counts, but no shot leaves the cone', () => {
        // Its center is 33 degrees aside, and it is 5.5 degrees to its edge.
        const rock = [10 * Math.cos(0.576), 10 * Math.sin(0.576)] as const;
        expect(shot(world(aim(30), [rock]))).toBeCloseTo(30, 0);
        expect(shot(world(aim(25), [rock]))).toBeUndefined();
    });

    test('near takes it too', () => {
        const ahead = (within?: number) => ({
            velocity: { x: 0, y: -1 },
            near: { target: 'rock', range: 15, ...(within && { within }) },
        });
        expect(shot(world(ahead(30), [[-10, 0]]))).toBeUndefined();
        expect(shot(world(ahead(), [[-10, 0]]))).toBeCloseTo(-90, 0);
        expect(shot(world(ahead(30), [[10, 0]]))).toBeCloseTo(-90, 0);
    });

    test.each([0, -5, 181])('refuses %d degrees', (within) => {
        const spec = world(
            { aim: { target: 'rock', range: 5, speed: 1, within } },
            [],
        );
        expect(() => parseGameSpec(spec)).toThrow('within');
    });
});
