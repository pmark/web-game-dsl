import { createWorldMap } from '../gamespec/worldMap.js';

const spec = {
    start: 'harbor',
    nodes: [
        { id: 'harbor', next: ['shoals', 'breakwater'] },
        { id: 'shoals', next: ['lighthouse'] },
        { id: 'breakwater', next: ['lighthouse'] },
        { id: 'lighthouse', next: [] },
    ],
};

test.each(['shoals', 'breakwater'])(
    'advances through %s only on wins',
    (branch) => {
        const map = createWorldMap(spec);
        expect(map.enter(branch)).toBe(false);
        expect(map.finish('won')).toBe(false);
        expect(map.enter('harbor')).toBe(true);
        expect(map.enter('harbor')).toBe(false);
        expect(map.finish('lost')).toBe(true);
        expect(map.snapshot().available).toEqual(['harbor']);
        expect(map.enter('harbor')).toBe(true);
        map.finish('won');
        expect(map.snapshot().available).toEqual(['shoals', 'breakwater']);
        expect(map.enter(branch)).toBe(true);
        map.finish('won');
        expect(map.snapshot().available).toEqual(['lighthouse']);
        expect(map.enter('lighthouse')).toBe(true);
        map.finish('lost');
        expect(map.snapshot().available).toEqual(['lighthouse']);
        expect(map.enter('lighthouse')).toBe(true);
        map.finish('won');
        expect(map.snapshot()).toEqual({
            cleared: ['harbor', branch, 'lighthouse'],
            current: null,
            available: [],
            complete: true,
        });
        map.reset();
        expect(map.snapshot().available).toEqual(['harbor']);
    },
);

test('map snapshots and authored connections are detached', () => {
    const input = structuredClone(spec);
    const map = createWorldMap(input);
    input.nodes[0].next.length = 0;
    map.enter('harbor');
    map.finish('won');
    const view = map.snapshot();
    view.available.length = 0;
    view.cleared.length = 0;
    expect(map.snapshot().available).toEqual(['shoals', 'breakwater']);
});

test.each([
    [{ id: 'a', next: ['missing'] }],
    [{ id: 'a', next: ['a'] }],
    [
        { id: 'a', next: [] },
        { id: 'b', next: [] },
    ],
    [
        { id: 'a', next: [] },
        { id: 'a', next: [] },
    ],
])('rejects invalid map data %j', (...nodes) => {
    expect(() => createWorldMap({ start: 'a', nodes })).toThrow();
});
