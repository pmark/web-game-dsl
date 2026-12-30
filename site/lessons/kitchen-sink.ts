import { chooseOrder, chooseTarget } from '../../demos/kitchen-sink/bot';
import { kitchenSink } from '../../demos/kitchen-sink/game';
import { paintSink, paintSprites } from '../../demos/kitchen-sink/sprites';
import type { GameSpec } from '../../src/gamespec/spec';
import type { Player } from '../../src/gamespec/trials';
import { type Lesson, edit, set } from './lesson';
import { contextOf } from './paint';

const spec: GameSpec = kitchenSink;

export const bot = (): Player => (now, order, can) => {
    const wanted = now.state === 'clog' ? chooseOrder(now) : undefined;
    if (wanted && can(wanted)) order(wanted);
    return chooseTarget(now);
};

export const lesson: Lesson = {
    id: 'kitchen-sink',
    game: 'Kitchen Sink',
    shows: 'Every option of the engine, working in one game',
    idea: 'This is the biggest one, and the place to look something up. It uses every option there is, and a test fails if one is missing. Take it chapter by chapter, and copy the part you need.',
    ticksPerSecond: 12,
    spec,
    steps: [
        {
            title: 'A sponge that shoots bubbles',
            about: 'The tap drips grease that comes for you. The sponge has an emitter that aims at the nearest grease. Grease hurts, and slows you with a status that lasts a second. A sponge that is worn out leaves a rag, a counter notices, and the game goes to a state that loses.',
            look: 'Drag to move. You shoot by yourself.',
            adds: [
                'sponge',
                'bubble',
                'grease',
                'tap',
                'greased',
                'scrub',
                'rag',
                'fallen',
                'worn',
            ],
        },
        {
            title: 'Pop it, then wipe it up',
            about: 'Popped grease leaves one droplet, which runs away and grows back into grease if you let it. One for one, so a mess never gets out of hand. Each droplet you wipe is worth more than the last, until something hurts you.',
            look: 'A droplet gives up when it is cornered.',
            adds: ['droplet', 'trickle', 'sparkle', 'spots', 'score', 'streak'],
        },
        {
            title: 'Things that hurt everybody',
            about: 'Soda bursts into a splash. A splash hurts grease, you and other cans, so one bubble can set off a whole row. It also leaves greasy things foaming, and the foam spreads by touch. Marbles roll in their lanes, and cups are solid. Soap heals when you come near it.',
            look: 'Wait until the grease is next to a can.',
            adds: [
                'cup',
                'marble',
                'pan',
                'soda',
                'splash',
                'fizzy',
                'fresh',
                'soap',
            ],
        },
        {
            title: 'Corks to kick',
            about: 'A touch launches a cork. It slides, bounces and stops by itself. It only hurts grease when it is fast enough, which is one line: a speed limit on the contact. A cork that has hit grease is oily, and slides farther.',
            look: 'Kick one into a crowd.',
            adds: ['cork', 'oily'],
        },
        {
            title: 'A duck with a following',
            about: 'The duck patrols and leaves tablets. A tablet gives you suds that circle you and scare grease away. It also launches fizz that finds its own target. Ducklings paddle after the duck in a line, and break off for a droplet.',
            look: 'Grab a tablet by the duck when there is a crowd.',
            adds: [
                'duck',
                'duckling',
                'stray',
                'wake',
                'tablet',
                'fizz',
                'sudsy',
                'suds',
                'scared',
            ],
        },
        {
            title: 'A finale in four parts',
            about: 'States give the game chapters: scrub, pull, clog and rinse. A transition leads from each to the next, and rules can belong to one of them. The plug gurgles before the boss comes out, because a boss needs an entrance. Two buttons spend points on help.',
            look: 'It takes about a minute to get to the clog.',
            adds: [
                'plug',
                'gurgle',
                'clog',
                'gunk',
                'spit',
                'swirl',
                'pull',
                'rinse',
                'pulled',
                'rinsed',
                'swap',
                'dodge',
            ],
        },
        {
            title: 'A clock and a dinner rush',
            about: 'One timer counts seconds. Another goes off once, half a minute in, as more grease walks in from the top. After three minutes the game is lost.',
            look: 'This is the whole game.',
            adds: ['seconds', 'rush'],
        },
    ],
    waits: (part, entry) =>
        part === 'outcomes' && JSON.stringify(entry).includes('"tick"')
            ? 6
            : undefined,
    twists: [
        {
            title: 'A row of sodas',
            about: 'Six cans across the sink. One bubble sets them all off.',
            change: (rules) => ({
                ...rules,
                spawns: [
                    ...rules.spawns,
                    ...[3, 5, 7, 9, 11, 13].map((x) => ({
                        kind: 'soda',
                        tick: 0,
                        at: { x, y: 17 },
                    })),
                ],
            }),
        },
        {
            title: 'A bigger family',
            about: 'The duck brings four ducklings, and they eat the droplets before you get there.',
            change: (rules) =>
                edit(rules, 'kinds', 'duck', (kind) =>
                    set(kind, 'carries.0.count', 4),
                ),
        },
        {
            title: 'Sudsy for longer',
            about: 'The suds from a tablet last fifteen seconds instead of five.',
            change: (rules) =>
                edit(rules, 'statuses', 'sudsy', (status) =>
                    set(status, 'duration', 180),
                ),
        },
    ],
    borrow: [
        'A boss with an entrance, a guard and a second form',
        'A chain of things that set each other off',
        'A companion that collects things for you',
    ],
    files: {
        'game.ts': 'All the rules, with a comment on most of them',
        'features.ts': 'Every option, and where the game uses it',
        'bot.ts': 'Plays the same winning run each time',
        'main.ts': 'The page, with a log of every rule that fires',
        'kitchen-sink.test.ts':
            'Fails when the engine has an option that isn’t used here',
    },
    copy: 'honey-hurry',
    ask: 'a game where I tidy a workshop, with paint cans that burst and set each other off, and a robot vacuum that wakes up at the end',
    bot,
    leads: 'sponge',
    tools: [
        { command: 'swap', label: 'Tablet for 100' },
        { command: 'dodge', label: 'Dodge for 20' },
    ],
    tally: [
        { label: 'Spots', counter: 'spots' },
        { label: 'Score', counter: 'score' },
    ],
    painter(canvas, floor) {
        const g = contextOf(canvas);
        const radii = new Map(spec.kinds.map(({ id, radius }) => [id, radius]));
        let sprites = new Map<string, HTMLCanvasElement>();
        return {
            load() {},
            resize(unit) {
                sprites = paintSprites(radii, unit);
                paintSink(floor, canvas.width, canvas.height, unit);
            },
            draw({ entities, tick, unit }) {
                g.clearRect(0, 0, canvas.width, canvas.height);
                // The sponge goes on top, so a crowd never hides it.
                for (const { kind, at, radius, statuses } of [
                    ...entities.filter(({ kind }) => kind !== 'sponge'),
                    ...entities.filter(({ kind }) => kind === 'sponge'),
                ]) {
                    const sprite = sprites.get(kind);
                    if (!sprite) continue;
                    // A status can change its size.
                    const scale = radius / (radii.get(kind) ?? radius);
                    g.save();
                    g.translate(at.x * unit, at.y * unit);
                    if (kind === 'swirl') g.rotate(tick * -0.5);
                    if (kind === 'marble' || kind === 'cork')
                        g.rotate((at.x + at.y) * 1.4);
                    g.scale(scale, scale);
                    g.drawImage(sprite, -sprite.width / 2, -sprite.height / 2);
                    g.restore();
                    const ring = statuses?.includes('fizzy')
                        ? '#ffffff'
                        : statuses?.includes('greased')
                          ? '#8a5a24'
                          : undefined;
                    if (!ring) continue;
                    g.beginPath();
                    g.arc(
                        at.x * unit,
                        at.y * unit,
                        (radius + 0.12) * unit,
                        0,
                        Math.PI * 2,
                    );
                    g.lineWidth = 0.18 * unit;
                    g.strokeStyle = ring;
                    g.stroke();
                }
            },
        };
    },
};
