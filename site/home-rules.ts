/**
 * The examples on the homepage. The page runs exactly the rules that it shows,
 * and the README shows the same ones, so neither can say something untrue.
 */
import { rules as honeyHurry, meadowFor } from '../demos/honey-hurry/spec';
import { kitchenSink } from '../demos/kitchen-sink/game';
import { rows } from '../demos/map-sketch/game';
import { pond } from '../demos/pond/spec';
import { sheepdog } from '../demos/sheepdog/spec';
import { tug } from '../demos/star-tug/game';
import { room } from '../demos/tinderbox/game';
import {
    type Contact,
    type GameSpec,
    parseGameSpec,
} from '../src/gamespec/spec';

export const TICKS_PER_SECOND = 20;

/** How to get from nothing to a game in a browser. */
export const COMMANDS = `git clone https://github.com/pmark/web-game-dsl.git
cd web-game-dsl
npm ci
npm run new -- ../my-game --from honey-hurry
cd ../my-game
npm install
npm run dev`;

/** What to say to a coding agent. */
export const PROMPT =
    'Read https://pmark.github.io/web-game-dsl/llms.txt and follow it to set up Web Game DSL. Then make a game where I herd fireflies into a jar while bats try to eat them. Start from the closest example, and check its frame rate before you show me.';

/** The first change that llms.txt has an agent make to Honey Hurry. */
export const RAIN = `// for a drop of rain, in place of lifetime: 7
lifetime: 7, drops: [{ kind: 'flower', on: 'expire' }]`;

/** A whole game: walk to five coins. */
export const first: GameSpec = {
    version: 1,
    arena: { width: 24, height: 24 },
    counters: { coins: 0 },
    kinds: [
        {
            id: 'hero',
            radius: 1,
            movement: [{ type: 'pointer', speed: 0.35 }],
        },
        { id: 'coin', radius: 0.7 },
    ],
    spawns: [
        { kind: 'hero', tick: 0, at: { x: 12, y: 12 } },
        { kind: 'coin', tick: 0, at: { x: 4, y: 5 } },
        { kind: 'coin', tick: 0, at: { x: 20, y: 5 } },
        { kind: 'coin', tick: 0, at: { x: 21, y: 13 } },
        { kind: 'coin', tick: 0, at: { x: 18, y: 21 } },
        { kind: 'coin', tick: 0, at: { x: 4, y: 20 } },
    ],
    contacts: [
        {
            first: 'hero',
            second: 'coin',
            effects: [
                { type: 'remove', side: 'second' },
                { type: 'add', counter: 'coins', amount: 1 },
            ],
        },
    ],
    outcomes: [
        {
            result: 'won',
            when: {
                type: 'counter',
                counter: 'coins',
                comparison: 'at-least',
                value: 5,
            },
        },
    ],
};

const slimes: Partial<GameSpec> = {
    kinds: [
        {
            id: 'slime',
            radius: 0.9,
            health: 2,
            tags: ['flammable'],
            movement: [{ type: 'seek', target: 'hero', range: 40, speed: 0.1 }],
        },
    ],
    spawns: [
        { kind: 'slime', tick: 30, at: { x: 1, y: 1 } },
        { kind: 'slime', tick: 70, at: { x: 23, y: 1 } },
        { kind: 'slime', tick: 110, at: { x: 1, y: 23 } },
        { kind: 'slime', tick: 150, at: { x: 23, y: 23 } },
    ],
    contacts: [
        {
            first: 'slime',
            second: 'hero',
            effects: [{ type: 'remove', side: 'second' }],
        },
    ],
    outcomes: [
        {
            result: 'lost',
            when: {
                type: 'count',
                of: 'hero',
                comparison: 'at-most',
                value: 0,
            },
        },
    ],
};

const fire: Partial<GameSpec> = {
    statuses: [
        {
            id: 'burning',
            duration: 80,
            tags: ['hot'],
            damage: { amount: 1, every: 20 },
        },
    ],
    kinds: [{ id: 'torch', radius: 1, tags: ['hot'] }],
    spawns: [
        { kind: 'torch', tick: 0, at: { x: 8, y: 8 } },
        { kind: 'torch', tick: 0, at: { x: 16, y: 17 } },
    ],
    contacts: [
        {
            first: 'hot',
            second: 'flammable',
            effects: [{ type: 'apply', side: 'second', status: 'burning' }],
        },
    ],
};

const fox: Partial<GameSpec> = {
    kinds: [
        {
            id: 'fox',
            radius: 0.8,
            tags: ['flammable'],
            movement: [
                {
                    type: 'seek',
                    target: 'slime',
                    range: 7,
                    speed: 0.3,
                    around: 'owner',
                },
                { type: 'follow', distance: 2, speed: 0.4 },
            ],
        },
    ],
    spawns: [{ kind: 'fox', tick: 0, at: { x: 12, y: 7 } }],
    contacts: [
        {
            first: 'hero',
            second: 'fox',
            effects: [{ type: 'join', side: 'second' }],
        },
    ],
};

/** Each one goes on top of those before it. */
export const steps: readonly Readonly<{
    title: string;
    about: string;
    adds: Partial<GameSpec>;
}>[] = [
    {
        title: 'A hero and five coins',
        about: 'This is a whole game. The hero walks to your finger, and touching all five coins wins.',
        adds: first,
    },
    {
        title: 'Add slimes',
        about: 'Four slimes come out of the corners, one after another. One touch loses the game.',
        adds: slimes,
    },
    {
        title: 'Add fire',
        about: 'Hot things light flammable ones, and whatever burns is hot too. So lead a slime past a torch, and it can light the next slime.',
        adds: fire,
    },
    {
        title: 'Add a fox',
        about: 'Touch the fox and it follows you. No rule is about foxes and fire, but the fox is flammable. Walk it past a torch and it carries the fire to the slimes.',
        adds: fox,
    },
];

/** The game with everything up to this step, counting from 0. */
export function gameAt(step: number): GameSpec {
    const spec: Record<string, unknown> = {};
    for (const { adds } of steps.slice(0, step + 1))
        for (const [key, value] of Object.entries(adds)) {
            const before = spec[key];
            spec[key] = Array.isArray(before) ? before.concat(value) : value;
        }
    return parseGameSpec(spec);
}

/** Writes data the way a person would type it, breaking only what is too long. */
export function print(value: unknown, wide = 62, indent = ''): string {
    if (typeof value === 'string') return `'${value.replace(/'/g, "\\'")}'`;
    if (typeof value !== 'object' || value === null) return String(value);
    const list = Array.isArray(value);
    const parts = Object.entries(value).map(
        ([key, part]) => [list ? '' : `${key}: `, part] as const,
    );
    const [open, close] = list ? ['[', ']'] : ['{ ', ' }'];
    const line = `${open}${parts
        .map(([key, part]) => key + print(part, Number.POSITIVE_INFINITY))
        .join(', ')}${close}`;
    if (line.length + indent.length <= wide) return line;
    const deeper = `${indent}    `;
    return `${open.trim()}\n${parts
        .map(([key, part]) => `${deeper}${key}${print(part, wide, deeper)},\n`)
        .join('')}${indent}${close.trim()}`;
}

/** The lines inside the outer braces of a printed object. */
export const printInside = (value: object, wide?: number) =>
    Object.entries(value)
        .map(([key, part]) => `${key}: ${print(part, wide)},`)
        .join('\n');

function contactIn(spec: GameSpec, one: string, other: string): Contact {
    const found = spec.contacts.find(
        ({ first, second }) => first === one && second === other,
    );
    if (!found) throw new Error(`No contact of ${one} and ${other} any more`);
    return found;
}

/** What each case study shows, with a rule read out of the game itself. */
export function caseStudies() {
    const sheep = sheepdog.kinds.find(({ id }) => id === 'sheep');
    if (!sheep?.movement) throw new Error('Sheepdog has no sheep any more');
    const soda = kitchenSink.kinds.find(({ id }) => id === 'soda');
    if (!soda) throw new Error('Kitchen Sink has no soda any more');
    return [
        {
            id: 'honey-hurry',
            title: 'A whole game in one short file',
            about: 'A swarm that grows, a load worth risking and a sky to watch. This rule makes the swarm part around a stone and close up behind it. No code flocks.',
            rule: contactIn(honeyHurry(meadowFor(1)), 'solid', 'winged'),
        },
        {
            id: 'tinderbox',
            title: 'Powers that combine by themselves',
            about: 'Fire has one rule. It names no power and no enemy, so embers, oil, slimes and your own fox all burn by it, and pass it on.',
            rule: contactIn(room([]), 'hot', 'flammable'),
        },
        {
            id: 'pond',
            title: 'A world that runs itself',
            about: 'A pike that eats turns into a full one, which rests and may have young. Nothing says how many fish there should be, so they boom and crash.',
            rule: contactIn(pond, 'pike', 'small'),
        },
        {
            id: 'sheepdog',
            title: 'Animals with minds of their own',
            about: 'This is all a sheep knows. The jams at the gate, the splits and the stragglers come from it. The same rules also play in 3D.',
            rule: { id: sheep.id, movement: sheep.movement },
        },
        {
            id: 'star-tug',
            title: 'A whole game in one gesture',
            about: 'Pull back, let go and watch. The dock counts each crate in a line and pays ten times the count, so a long, risky line is worth much more.',
            rule: contactIn(tug, 'dock', 'towed'),
        },
        {
            id: 'map-sketch',
            title: 'A map you can type',
            about: 'Each letter is a thing: # is a wall, ~ a bog, ^ a fire, g a gem and b a beetle. The rules never mention a place, so you can type a map of your own.',
            rule: rows.slice(0, 12),
        },
        {
            id: 'kitchen-sink',
            title: 'Every option in one game',
            about: 'The place to look up how an option is used. A soda can that is hit leaves a splash, and the splash hits other cans, so one bubble can set off a row.',
            rule: soda,
        },
    ];
}

/** What the engine says about a slip that is easy to make. */
export function mistake() {
    const rule = {
        first: 'hero',
        second: 'coins',
        effects: [{ type: 'remove', side: 'second' }],
    };
    try {
        parseGameSpec({ ...first, contacts: [rule] });
    } catch (error) {
        return { rule, message: String((error as Error).message) };
    }
    throw new Error('The engine should refuse a kind that does not exist');
}
