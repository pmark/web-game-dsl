import { game, tug } from '../../demos/star-tug/game';
import type { Player } from '../../src/gamespec/trials';
import { type Lesson, edit, set } from './lesson';
import { drawsGame } from './paint';

/** A round past the crates and home, again and again. */
const ROUND = [
    [0.6, -0.65],
    [-0.55, -0.45],
    [-0.6, -0.55],
    [-0.65, 0.45],
    [0.2, 0.4],
];
export const bot = (): Player => {
    let flicks = 0;
    let rests = 0;
    return ({ entities, state }, order, can) => {
        const target = entities.find(({ kind }) => kind === 'tug')?.id;
        if (target === undefined || state !== 'aim') return undefined;
        const [x, y] = ROUND[flicks % ROUND.length];
        const flick = { command: 'flick', target, aim: { x, y } };
        // It goes at once, before the saws are in its way again.
        if (rests++ < 1 || !can(flick)) return undefined;
        rests = 0;
        flicks++;
        order(flick);
        return undefined;
    };
};

export const lesson: Lesson = {
    id: 'star-tug',
    game: 'Star Tug',
    shows: 'A whole game played with one gesture',
    idea: 'Pull back, let go and watch. One flick is the only thing you can do, so everything else has to make you think about where to send it.',
    ticksPerSecond: 12,
    spec: tug,
    steps: [
        {
            title: 'Pull back and let go',
            about: 'The flick is a command that launches the tug the way you aimed. Friction slows it down, and it bounces off the edge. Two states take turns: you can only aim when nothing is moving.',
            look: 'Press anywhere on the picture, pull back and let go.',
            adds: ['tug', 'flick', 'aim', 'roll'],
        },
        {
            title: 'Rocks in the way',
            about: 'A rock has two effects on the tug. The bounce turns it around and the push moves it out, so it never sticks in the rock.',
            look: 'A bank shot off a rock can go where a straight one can’t.',
            adds: ['rock'],
        },
        {
            title: 'Crates that line up',
            about: 'A touch makes the crate join the tug and become a towed crate. A towed one follows with a trail: it takes the path of the one in front of it, like the cars of a train.',
            look: 'Pick up several and watch how wide the line swings when you turn.',
            adds: ['crate', 'towed'],
        },
        {
            title: 'A dock that pays for long lines',
            about: 'The dock takes the crates one by one. Each adds 1 to the tow, and then 10 times the tow to the score. The first is worth 10 and the fifth is worth 50. This one line of code is why you stay out for one more crate.',
            look: 'Five crates in one line make 150 points. Five trips make 50.',
            adds: ['dock', 'score', 'tow'],
        },
        {
            title: 'Saws that cut the line',
            about: 'A saw removes a towed crate and puts a loose one in its place. It never hurts the tug. A long line takes longer to pass, so the danger grows with the reward, and no rule says so.',
            look: 'Wait for a saw to go by before you let go.',
            adds: ['saw'],
        },
        {
            title: 'Nine flicks',
            about: 'Each flick now costs fuel. Out of fuel, the game goes to a third state, where a timer waits for the line to dock before it takes the tug away. Losing is only the absence of a tug.',
            look: 'This is the whole game. The last flick can still win it.',
            adds: ['fuel', 'dry'],
        },
    ],
    twists: [
        {
            title: 'On ice',
            about: 'The tug slides more than twice as far, off the walls and back again.',
            change: (spec) =>
                edit(spec, 'kinds', 'tug', (kind) =>
                    set(kind, 'friction', 0.02),
                ),
        },
        {
            title: 'Saws that mean it',
            about: 'A saw now destroys the tug as well. Without a tug, the game is lost.',
            change: (spec) => ({
                ...spec,
                contacts: [
                    ...spec.contacts,
                    {
                        first: 'saw',
                        second: 'tug',
                        effects: [{ type: 'remove', side: 'second' }],
                    },
                ],
            }),
        },
        {
            title: 'Fast saws',
            about: 'Twice the speed. Timing matters more than aim.',
            change: (spec) =>
                edit(spec, 'kinds', 'saw', (kind) =>
                    set(kind, 'movement.0.speed', 0.34),
                ),
        },
    ],
    borrow: [
        'Curling, where a stone pushes others off the mark',
        'A frog that collects a line of tadpoles, one jump at a time',
        'Golf in a kitchen, with a pea and a running tap',
    ],
    files: {
        'game.ts':
            'Everything: the rules, the flick, the fuel tube and the pictures',
        'star-tug.test.ts':
            'That one long line wins, and that five short trips lose',
    },
    copy: 'star-tug',
    ask: 'a game where I flick a frog across a pond and it collects a line of tadpoles, while a heron walks up and down',
    bot,
    flick: game.flick,
    tally: [
        { label: 'Score', counter: 'score' },
        { label: 'Fuel', counter: 'fuel' },
    ],
    painter: drawsGame(game),
};
