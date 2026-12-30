import { drawThings, paintGround } from '../../demos/map-sketch/art';
import { game, legend, rows } from '../../demos/map-sketch/game';
import { describeMap } from '../../src/gamespec/map';
import type { Point } from '../../src/gamespec/spec';
import type { Player } from '../../src/gamespec/trials';
import { type Lesson, edit, set } from './lesson';
import { contextOf } from './paint';

/** Another map for the same rules. */
const HALL = [
    '################',
    '#..g........g..#',
    '#..............#',
    '#..##..~~..##..#',
    '#..##..~~..##..#',
    '#......~~......#',
    '#.b....~~....b.#',
    '#..##..~~..##..#',
    '#..##..~~..##..#',
    '#......~~......#',
    '#^^^^......^^^^#',
    '#......gg......#',
    '#^^^^......^^^^#',
    '#..............#',
    '#..##..b...##..#',
    '#..##......##..#',
    '#..............#',
    '#.g..........g.#',
    '#..............#',
    '#......P.......#',
    '################',
];

/** Walks to the nearest gem, or around the room, past walls and fire. */
export const bot = (): Player => {
    const corners = [
        { x: 2.5, y: 18.5 },
        { x: 13.5, y: 18.5 },
        { x: 13.5, y: 11.5 },
        { x: 8.5, y: 11.5 },
    ];
    let next = 0;
    return ({ entities }) => {
        const hero = entities.find(({ kind }) => kind === 'hero');
        if (!hero) return undefined;
        const cell = ({ x, y }: Point) => `${Math.floor(x)},${Math.floor(y)}`;
        const shut = new Set(
            entities
                .filter(({ kind }) => kind === 'wall' || kind === 'fire')
                .map(({ at }) => cell(at)),
        );
        const gems = entities.filter(({ kind }) => kind === 'gem');
        if (cell(hero.at) === cell(corners[next]))
            next = (next + 1) % corners.length;
        const goals = new Set(
            (gems.length ? gems.map(({ at }) => at) : [corners[next]]).map(
                cell,
            ),
        );
        // A search outwards from the hero, which remembers the first step.
        const start = {
            x: Math.floor(hero.at.x) + 0.5,
            y: Math.floor(hero.at.y) + 0.5,
        };
        const seen = new Set([cell(start)]);
        let edge: { at: Point; first?: Point }[] = [{ at: start }];
        while (edge.length > 0) {
            const further: typeof edge = [];
            for (const { at, first } of edge) {
                if (goals.has(cell(at))) return first ?? at;
                for (const [x, y] of [
                    [0, 1],
                    [1, 0],
                    [0, -1],
                    [-1, 0],
                ]) {
                    const to = { x: at.x + x, y: at.y + y };
                    if (seen.has(cell(to)) || shut.has(cell(to))) continue;
                    seen.add(cell(to));
                    further.push({ at: to, first: first ?? to });
                }
            }
            edge = further;
        }
        return undefined;
    };
};

export const lesson: Lesson = {
    id: 'map-sketch',
    game: 'Map Sketch',
    shows: 'A map typed as text, that anyone can change',
    idea: 'The level is a drawing made of letters. A child can change it, and so can an agent, which can read it back and be told what is wrong with it. The rules never mention a place.',
    ticksPerSecond: 12,
    spec: game(rows),
    steps: [
        {
            title: 'Letters become a place',
            about: 'Each row is a line of text, and the legend says what each letter is. readMap gives back the size of the arena and a list of what stands where. The hero is one of the letters. A push keeps it out of the walls.',
            look: 'Compare the picture with the text. # is a wall and P is you.',
            adds: ['wall', 'hero'],
            source: [
                {
                    file: 'demos/map-sketch/game.ts',
                    from: 'export const legend',
                    to: '];',
                },
                {
                    file: 'demos/map-sketch/game.ts',
                    from: 'export const rows',
                    to: '];',
                },
                {
                    file: 'demos/map-sketch/game.ts',
                    from: 'const { arena, spawns, at }',
                    to: 'const { arena, spawns, at }',
                },
            ],
        },
        {
            title: 'Gems to collect',
            about: 'The counter starts at however many g’s the map has, and the game is won at 0. So a new map needs no other change.',
            look: 'Collect them all.',
            adds: ['gem', 'gems'],
        },
        {
            title: 'Beetles that chase you',
            about: 'A beetle comes for you when you are near. It gets one bite, which costs a heart. You and the beetles share the tag walker, so the rules for walls are already there.',
            look: 'Beetles don’t find their way around walls. Use that.',
            adds: ['beetle', 'hearts'],
        },
        {
            title: 'Bogs that slow everyone',
            about: 'A bog applies a status for as long as a walker stands in it. It says walker, so it slows the beetles as much as you.',
            look: 'Cross at the edge, and let them wade through the middle.',
            adds: ['bog', 'stuck'],
        },
        {
            title: 'Fire that burns everyone',
            about: 'Fire hurts any walker, too. Beetles only look at you, so you can lead them through it.',
            look: 'This is the whole game.',
            adds: ['fire', 'burning'],
        },
        {
            title: 'Let an agent read the map back',
            about: 'describeMap says in words what a map holds and what can’t be reached from the start. That is how an agent checks a level that it can’t see. A row that is too long or a letter without a meaning is an error that says where.',
            look: 'Wall in a gem in the game’s own map editor, and it says so.',
            says: () =>
                describeMap({ rows, legend }, { from: 'P', blocks: ['#'] }),
        },
    ],
    twists: [
        {
            title: 'Another map',
            about: 'The same rules in a hall with a bog down the middle. Only the text is new.',
            change: () => game(HALL),
            shows: HALL.join('\n'),
        },
        {
            title: 'Clever beetles',
            about: 'They see you from anywhere, and find their way around walls.',
            change: (spec) =>
                edit(spec, 'kinds', 'beetle', (kind) =>
                    set(
                        set(kind, 'movement.0.range', 40),
                        'movement.0.route',
                        true,
                    ),
                ),
        },
        {
            title: 'Fire that is catching',
            about: 'Whatever burns is hot, and sets fire to any walker that it touches. One burning beetle can light the next.',
            change: (spec) => ({
                ...edit(spec, 'statuses', 'burning', (status) => ({
                    ...status,
                    tags: ['hot'],
                })),
                contacts: [
                    ...spec.contacts,
                    {
                        first: 'hot',
                        second: 'walker',
                        effects: [
                            {
                                type: 'apply',
                                side: 'second',
                                status: 'burning',
                            },
                        ],
                    },
                ],
            }),
        },
    ],
    borrow: [
        'A mouse in a pantry that somebody drew at breakfast',
        'A level a day, typed into a chat',
        'A museum at night, with guards for beetles',
    ],
    files: {
        'game.ts': 'The map, what each letter means, and all the rules',
        'art.ts': 'Draws it',
        'main.ts': 'The page, with a map that you can edit while you play',
        'map-sketch.test.ts': 'What must stay true',
    },
    copy: 'sheepdog',
    ask: 'a game where a mouse steals cheese from a pantry that is drawn as a text map, and let me change the map myself',
    bot,
    leads: 'hero',
    tally: [
        { label: 'Gems left', counter: 'gems' },
        { label: 'Hearts', counter: 'hearts' },
    ],
    painter(canvas, floor, step) {
        const g = contextOf(canvas);
        const map = step === 6 ? HALL : rows;
        // The ground is painted, so a bog only shows once there is one.
        const drawn = step < 3 ? map.map((row) => row.replace(/~/g, '.')) : map;
        return {
            load() {},
            resize(unit) {
                floor.width = canvas.width;
                floor.height = canvas.height;
                paintGround(contextOf(floor), drawn, unit);
            },
            draw: (frame) => drawThings(g, frame),
        };
    },
};
