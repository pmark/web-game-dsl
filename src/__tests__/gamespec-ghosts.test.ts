import {
    createGhostRecorder,
    createGhosts,
    ghostAt,
    ghostTicks,
    recordGhost,
} from '../gamespec/ghosts';
import { createSimulation } from '../gamespec/simulation';
import type { GameSpec } from '../gamespec/spec';

/** Swim 4 to the right to win. */
const spec: GameSpec = {
    version: 1,
    arena: { width: 10, height: 10 },
    counters: { home: 0 },
    kinds: [
        {
            id: 'hero',
            radius: 0.5,
            movement: [{ type: 'pointer', speed: 1 }],
        },
        { id: 'flag', radius: 0.5 },
    ],
    spawns: [
        { kind: 'hero', tick: 0, at: { x: 1, y: 5 } },
        { kind: 'flag', tick: 0, at: { x: 6, y: 5 } },
    ],
    contacts: [
        {
            first: 'hero',
            second: 'flag',
            effects: [{ type: 'add', counter: 'home', amount: 1 }],
        },
    ],
    outcomes: [
        {
            result: 'won',
            when: {
                type: 'counter',
                counter: 'home',
                comparison: 'at-least',
                value: 1,
            },
        },
    ],
};
const straight = () => ({ x: 9, y: 5 });

test("a bot's ghost is where the bot was, between ticks too", () => {
    const ghost = recordGhost(spec, 'hero', straight);
    if (!ghost) throw new Error('The bot should win');
    expect(ghostTicks(ghost)).toBe(4);
    expect(ghostAt(ghost, 0)).toEqual({ x: 1, y: 5 });
    expect(ghostAt(ghost, 2.5)).toEqual({ x: 3.5, y: 5 });
    expect(ghostAt(ghost, 4)).toBeUndefined();
});

test('a slower pace takes the same way in more ticks', () => {
    const ghost = recordGhost(spec, 'hero', straight) ?? [];
    expect(ghostTicks(ghost, 0.5)).toBe(8);
    expect(ghostAt(ghost, 5, 0.5)).toEqual({ x: 3.5, y: 5 });
    expect(ghostAt(ghost, 7.9, 0.5)).toBeDefined();
    expect(ghostAt(ghost, 8, 0.5)).toBeUndefined();
});

test('a bot that does not win leaves no ghost', () => {
    expect(recordGhost(spec, 'hero', () => undefined, 20)).toBeUndefined();
});

test('a recorder starts again with each run', () => {
    const recorder = createGhostRecorder('hero');
    const sim = createSimulation(spec);
    for (const ticks of [3, 2]) {
        let before = sim.reset();
        for (let i = 0; i < ticks; i++) {
            const after = sim.step(straight());
            recorder.ticked(before, after);
            before = after;
        }
        expect(ghostTicks(recorder.ghost())).toBe(ticks);
    }
});

describe('the best of each level', () => {
    const slow = [0, 0, 100, 0, 200, 0];
    const quick = [0, 0, 200, 0];
    const stored = new Map<string, string>();
    beforeEach(() => {
        stored.clear();
        Object.assign(globalThis, {
            localStorage: {
                getItem: (key: string) => stored.get(key) ?? null,
                setItem: (key: string, value: string) => stored.set(key, value),
            },
        });
    });
    afterEach(() => {
        Reflect.deleteProperty(globalThis, 'localStorage');
    });

    test('only a quicker run replaces it, and it outlasts the page', () => {
        const ghosts = createGhosts('test');
        expect(ghosts.read(1)).toBeUndefined();
        expect(ghosts.offer(1, slow)).toBe(true);
        expect(ghosts.offer(1, slow)).toBe(false);
        expect(ghosts.offer(1, quick)).toBe(true);
        expect(ghosts.offer(1, slow)).toBe(false);
        expect(createGhosts('test').read(1)).toEqual(quick);
        expect(createGhosts('test').read(2)).toBeUndefined();
        expect(createGhosts('other').read(1)).toBeUndefined();
    });

    test('without a name nothing is stored', () => {
        const ghosts = createGhosts();
        ghosts.offer(1, quick);
        expect(ghosts.read(1)).toEqual(quick);
        expect(stored.size).toBe(0);
    });

    test('a broken or missing store does no harm', () => {
        for (const text of ['{', '[1,2,3]', '["a","b","c","d"]', '7']) {
            stored.set('gamespec-ghost-test-1', text);
            expect(createGhosts('test').read(1)).toBeUndefined();
        }
        Reflect.deleteProperty(globalThis, 'localStorage');
        const ghosts = createGhosts('test');
        expect(ghosts.offer(1, quick)).toBe(true);
        expect(ghosts.read(1)).toEqual(quick);
    });
});
