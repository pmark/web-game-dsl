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
const ids = spec.nodes.map(({ id }) => id);

/** Plays a place and says whether it was open. */
function win(map: ReturnType<typeof createWorldMap>, id: string, marks = 0) {
    return map.enter(id) && map.finish('won', marks);
}

test('only a win opens the places after it, and what is open stays open', () => {
    const map = createWorldMap(spec);
    expect(map.finish('won')).toBe(false);
    expect(map.enter('shoals')).toBe(false);
    expect(map.enter('harbor')).toBe(true);
    expect(map.finish('lost', 3)).toBe(true);
    expect(map.snapshot()).toMatchObject({ won: [], open: ['harbor'] });
    win(map, 'harbor');
    expect(map.snapshot().open).toEqual(['harbor', 'shoals', 'breakwater']);
    win(map, 'shoals');
    expect(map.snapshot()).toMatchObject({ open: ids, reached: false });
    win(map, 'lighthouse');
    expect(map.snapshot().reached).toBe(true);
    expect(win(map, 'breakwater')).toBe(true);
});

test('a place can be played again, and keeps its most marks', () => {
    const map = createWorldMap(spec);
    win(map, 'harbor', 1);
    win(map, 'harbor', 3);
    win(map, 'harbor', 2);
    win(map, 'shoals', 2);
    const { marks, total } = map.snapshot();
    expect(marks).toEqual({ harbor: 3, shoals: 2 });
    expect(total).toBe(5);
});

test('suggests what to play next', () => {
    const map = createWorldMap(spec);
    const next = () => map.snapshot().suggested;
    expect(next()).toBe('harbor');
    win(map, 'harbor', 2);
    expect(next()).toBe('shoals');
    // The one that was lost.
    map.enter('breakwater');
    map.finish('lost');
    expect(next()).toBe('breakwater');
    win(map, 'breakwater', 3);
    expect(next()).toBe('lighthouse');
    win(map, 'lighthouse', 3);
    expect(next()).toBe('shoals');
    win(map, 'shoals', 3);
    expect(next()).toBe('harbor');
});

test('goes on from its record on another visit, and from another player’s', () => {
    const map = createWorldMap(spec);
    win(map, 'harbor', 2);
    win(map, 'shoals', 1);
    const kept = JSON.parse(JSON.stringify(map.record()));
    expect(kept).toEqual({ v: 1, won: { harbor: 2, shoals: 1 } });
    const later = createWorldMap(spec, kept);
    expect(later.snapshot()).toMatchObject({ open: ids, total: 3 });
    later.load({ v: 1, won: { harbor: 1 } });
    expect(later.snapshot()).toMatchObject({ won: ['harbor'], total: 1 });
    later.load();
    expect(later.snapshot()).toMatchObject({ won: [], open: ['harbor'] });
});

test.each([
    undefined,
    null,
    'x',
    7,
    {},
    { v: 1 },
    { v: 1, won: null },
    { v: 2, won: { harbor: 1 } },
    { v: 1, won: { harbor: 'three', shoals: -1, gone: 3 } },
])('starts afresh from a record like %j', (record) => {
    const { won, open, total } = createWorldMap(spec, record).snapshot();
    expect([won, open, total]).toEqual([[], ['harbor'], 0]);
});

test('joins what another tab won, and loses nothing', () => {
    const map = createWorldMap(spec, { v: 1, won: { harbor: 3 } });
    win(map, 'shoals', 1);
    map.join({ v: 1, won: { harbor: 2, breakwater: 2, shoals: 2 } });
    map.join(undefined);
    expect(map.record().won).toEqual({ harbor: 3, breakwater: 2, shoals: 2 });
});

test('snapshots and authored connections are detached', () => {
    const input = structuredClone(spec);
    const map = createWorldMap(input);
    input.nodes[0].next.length = 0;
    win(map, 'harbor');
    const view = map.snapshot();
    view.open.length = 0;
    view.won.length = 0;
    expect(map.snapshot().open).toHaveLength(3);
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
