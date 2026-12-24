import { type MapSpec, describeMap, readMap } from '../gamespec/map.js';
import { createSimulation } from '../gamespec/simulation.js';

const legend = {
    '#': 'wall',
    '.': null,
    P: 'hero',
    g: 'gem',
    e: { kind: 'bat', tick: 24 },
};
const room: MapSpec = {
    legend,
    rows: ['######', '#P.#g#', '#.e###', '######'],
};

test('letters become spawns at the center of their cell', () => {
    const { arena, spawns, at } = readMap({ ...room, cell: 2 });
    expect(arena).toEqual({ width: 12, height: 8 });
    expect(spawns.filter(({ kind }) => kind !== 'wall')).toEqual([
        { kind: 'hero', tick: 0, at: { x: 3, y: 3 } },
        { kind: 'gem', tick: 0, at: { x: 9, y: 3 } },
        { kind: 'bat', tick: 24, at: { x: 5, y: 5 } },
    ]);
    expect(at.g).toEqual([{ x: 9, y: 3 }]);
});

test('every mistake is reported at once, by row', () => {
    const rows = ['######', '#P..#', '#..?.#', '#######', '######'];
    expect(() => readMap({ legend, rows })).toThrow(
        [
            'Invalid map:',
            '- row 1 has 5 letters, but most have 6: "#P..#"',
            '- "?" at (3,2) is not in the legend',
            '- row 3 has 7 letters, but most have 6: "#######"',
        ].join('\n'),
    );
});

const road = (rows: string[]): MapSpec => ({
    rows,
    legend: { '.': null, '=': null, S: null, K: 'keep' },
    paths: [{ id: 'road', from: 'S', to: 'K', along: '=' }],
});

test('a drawn road becomes the corners of a path', () => {
    const { paths } = readMap(road(['S==.', '..=.', '..=K']));
    expect(paths).toEqual([
        {
            id: 'road',
            points: [
                { x: 0.5, y: 0.5 },
                { x: 2.5, y: 0.5 },
                { x: 2.5, y: 2.5 },
                { x: 3.5, y: 2.5 },
            ],
        },
    ]);
});

test.each([
    ['stops', ['S=..', '...K'], 'stops at (1,0) before it reaches "K"'],
    ['splits', ['S==K', '.=..'], 'splits at (1,0) toward (2,0) and (1,1)'],
    ['has a loose piece', ['S=K', '...', '==.'], '(0,2) (1,2) is not part'],
    ['has two starts', ['S=SK'], 'needs exactly one "S", but the map has 2'],
])('a road that %s says where', (_, rows, message) => {
    expect(() => readMap(road(rows))).toThrow(message);
});

test('the description names what is walled off', () => {
    const text = describeMap(room, { from: 'P', blocks: ['#'] });
    expect(text).toContain("g gem: 1, (4,1) CAN'T BE REACHED");
    expect(text).toContain('e bat: 1, (2,2) 2 steps');
});

test('the description names every walled off cell, however many there are', () => {
    const rows = ['P.........', '##########', 'gggggggggg'];
    const text = describeMap({ rows, legend }, { from: 'P', blocks: ['#'] });
    expect(text.match(/CAN'T BE REACHED/g)).toHaveLength(10);
});

test('the description refuses a blocker that is not a letter', () => {
    expect(() => describeMap(room, { from: 'P', blocks: ['wall'] })).toThrow(
        'blocks lists "wall"',
    );
});

test('an empty row and a wide character are blamed on the right row', () => {
    expect(() => readMap({ legend, rows: ['', '###'] })).toThrow('row 0 has 0');
    expect(() => readMap({ legend, rows: ['P.\u{1f332}', '...'] })).toThrow(
        /^Invalid map:\n- "\u{1f332}" at \(2,0\) is not in the legend$/u,
    );
});

test('a road with one letter for both ends is refused', () => {
    const paths = [{ id: 'loop', from: 'S', to: 'S', along: '=' }];
    expect(() => readMap({ ...road(['S=K']), paths })).toThrow(
        'path "loop" starts and ends at the same letter',
    );
});

test('a letter can belong to waves, and one gate can serve them all', () => {
    const waves: MapSpec = {
        rows: ['G...b'],
        legend: {
            '.': null,
            b: { kind: 'boss', state: 'two', health: 3 },
            G: [
                { kind: 'imp', state: 'one' },
                { kind: 'imp', state: 'one', tick: 2 },
                { kind: 'bat', state: 'two', tick: 1 },
            ],
        },
    };
    expect(describeMap(waves, { from: 'G', blocks: [] })).toContain(
        'G imp in one and bat in two: 1',
    );
    const { arena, spawns } = readMap(waves);
    const sim = createSimulation({
        version: 1,
        arena,
        spawns,
        counters: {},
        states: ['one', 'two'],
        kinds: [
            { id: 'imp', radius: 0.4, lifetime: 2 },
            { id: 'bat', radius: 0.4 },
            { id: 'boss', radius: 0.4, health: 5 },
        ],
        contacts: [],
        transitions: [
            {
                from: 'one',
                to: 'two',
                when: {
                    type: 'count',
                    of: 'imp',
                    comparison: 'at-most',
                    value: 0,
                },
            },
        ],
        outcomes: [],
    });
    const seen = (state: string) => {
        let now = sim.snapshot();
        while (now.state !== state && now.tick < 20) now = sim.step();
        return now;
    };
    expect(seen('one').entities.map(({ kind }) => kind)).toEqual(['imp']);
    seen('two');
    sim.step();
    expect(sim.step().entities).toMatchObject([
        { kind: 'boss', health: 3, at: { x: 4.5, y: 0.5 } },
        { kind: 'bat', at: { x: 0.5, y: 0.5 } },
    ]);
});

test.each([
    ['{"state":"one"}', { state: 'one' }],
    ['"imp"', ['imp']],
    ['null', [null]],
])('a legend that says %s where it needs a kind is refused', (said, G) => {
    const map = { rows: ['G'], legend: { G } } as unknown as MapSpec;
    expect(() => readMap(map)).toThrow(/legend "G" needs a kind/);
    expect(() => readMap(map)).toThrow(`not ${said}`);
});
