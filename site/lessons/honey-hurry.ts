import { game } from '../../demos/honey-hurry/game';
import { keeper } from '../../demos/honey-hurry/player';
import { meadowFor, rules } from '../../demos/honey-hurry/spec';
import type { Player } from '../../src/gamespec/trials';
import { type Lesson, edit, set } from './lesson';
import { drawsGame } from './paint';

/** Plays well once there is a hive. Before that it goes from flower to flower. */
export const bot = (): Player => {
    const plays = keeper();
    return (now, order, can) => {
        const { entities, counters } = now;
        if ('time' in counters) return plays(now, order, can);
        const bee = entities.find(({ kind }) => kind === 'bee');
        if (!bee) return undefined;
        const far = ({ at }: (typeof entities)[number]) =>
            Math.hypot(at.x - bee.at.x, at.y - bee.at.y);
        const full = counters.pollen >= 8 && 'nectar' in counters;
        return entities
            .filter(({ kind }) =>
                full ? ['hive', 'openHive'].includes(kind) : kind === 'flower',
            )
            .sort((one, two) => far(one) - far(two))[0]?.at;
    };
};

export const lesson: Lesson = {
    id: 'honey-hurry',
    game: 'Honey Hurry',
    shows: 'A whole game in one short file of rules',
    idea: 'A swarm that grows, a load that gets more tempting with each flower, and rain that you can see coming. Each part is a few rules. Together they ask one question all the time: one more flower, or home?',
    ticksPerSecond: 20,
    spec: rules(meadowFor(1)),
    steps: [
        {
            title: 'A bee and flowers',
            about: 'The bee goes where you point. An unseen meadow has an emitter, which puts a flower anywhere every so often. Touching a flower removes it and counts it.',
            look: 'Drag on the meadow to take over from the bot.',
            adds: ['bee', 'meadow', 'flower', 'pollen'],
        },
        {
            title: 'Every flower turns out a bee',
            about: 'The flower’s contact gets one more effect: spawn a worker. Workers have the same movement as the queen, so they all go where you point. A small push keeps them apart, and an unseen court around the queen gives her room. That is the whole swarm.',
            look: 'Turn sharply and see it stretch and close up again.',
            adds: ['worker', 'court'],
        },
        {
            title: 'A hive, and a load worth carrying',
            about: 'The load adds 2 times the flowers in it, less 1. So one flower is worth 1, two are worth 4 and ten are worth 100. The hive turns the load into honey and sets it back to nothing.',
            look: 'One trip with ten flowers pays twice as much as two trips with five.',
            adds: ['hive', 'nectar', 'honey', 'goal'],
        },
        {
            title: 'A hive that opens for the queen',
            about: 'Only the queen’s touch brings honey home, and players have to see that. When she comes near, a proximity rule turns the hive into another kind with an open door, and back when she leaves. A worker that touches a shut hive makes the queen sparkle.',
            look: 'Pass at a distance, then come close, and watch the door.',
            adds: ['openHive', 'asking'],
        },
        {
            title: 'Rain that you can see coming',
            about: 'A timer sets the load to nothing every twelve seconds. Everything else here is warning: a counter that runs down and darkens the meadow, a cloud, thunder and the first drops. A danger is only fair if you could have known.',
            look: 'The picture gets dark before the rain. That is your cue to fly home.',
            adds: ['sky', 'shower', 'lost', 'rumbles', 'time', 'cloud', 'drop'],
        },
        {
            title: 'Stones, a log and brambles',
            about: 'They share the tag solid, and one rule pushes anything with wings out of anything solid. The swarm parts around a stone and closes up behind it. No code flocks.',
            look: 'Fly a big swarm over the log.',
            adds: ['stone', 'log', 'bramble'],
        },
        {
            title: 'Something rare in a tight place',
            about: 'Golden flowers count as four, and grow only in the gap between two brambles. Royal jelly makes the bees fast for a while, and a bramble dazes only what hits it fast. So the two treats get in each other’s way.',
            look: 'Get the jelly, then try the gap.',
            adds: [
                'gold',
                'crack',
                'jelly',
                'comb',
                'rush',
                'fast',
                'dazed',
                'dazedBee',
                'stunned',
            ],
        },
        {
            title: 'A bell when it is enough',
            about: 'A counter keeps what the honey would be with the load at home. When it reaches the goal, the game goes to another state, and a bell and a ring from the hive hang on that. The rain can take it back.',
            look: 'This is the whole game, as the first level has it.',
            adds: ['total', 'calls', 'gather', 'enough'],
        },
    ],
    waits(part, entry) {
        // Winning and the end of the day come with the rain.
        const rains = part === 'timers' && (entry as { at: number }).at > 100;
        return part === 'outcomes' || rains ? 4 : undefined;
    },
    twists: [
        {
            title: 'Rain that makes flowers bloom',
            about: 'Each drop leaves a flower where it lands. The danger now feeds the swarm, and nobody wrote a rule for that.',
            change: (spec) =>
                edit(spec, 'kinds', 'drop', (kind) => ({
                    ...kind,
                    drops: [{ kind: 'flower', on: 'expire' }],
                })),
        },
        {
            title: 'Thicker brambles',
            about: 'Brambles daze any bee that flies at normal speed. Now you have to creep past them.',
            change: (spec) => ({
                ...spec,
                contacts: spec.contacts.map((contact) =>
                    contact.speed
                        ? { ...contact, speed: { above: 0.2 } }
                        : contact,
                ),
            }),
        },
        {
            title: 'A meadow in full bloom',
            about: 'Flowers come almost three times as fast. The swarm gets huge.',
            change: (spec) =>
                edit(spec, 'kinds', 'meadow', (kind) =>
                    set(kind, 'emitter.cooldown', 5),
                ),
        },
    ],
    borrow: [
        'A snowball that grows with everything it rolls over, and a sun that comes out',
        'A tram that fills with passengers who won’t wait for ever',
        'A diver who picks up one more shell while the air runs out',
    ],
    files: {
        'spec.ts':
            'All the rules, with one place for what differs between levels',
        'game.ts': 'Pictures, sounds, sparks and the background',
        'player.ts': 'The bot, with the hands of a machine or of a person',
        'bot.ts': 'Players that test it, from idle to careful',
        'honey-hurry.test.ts': 'What must stay true',
    },
    copy: 'honey-hurry',
    ask: 'a game where a snowball grows with everything it rolls over, and has to get into the shade before the sun comes out',
    bot,
    leads: 'bee',
    tally: game.tally,
    painter: drawsGame(game),
};
