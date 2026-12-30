import { herder } from '../../demos/sheepdog/bot';
import { game } from '../../demos/sheepdog/game';
import { sheepdog } from '../../demos/sheepdog/spec';
import type { Player } from '../../src/gamespec/trials';
import { type Lesson, edit, set } from './lesson';
import { drawsGame } from './paint';

/** Herds once there are sheep. Before that it only runs around. */
export const bot = (): Player => {
    const herds = herder();
    return (now, order, can) =>
        now.entities.some(({ kind }) => kind === 'sheep')
            ? // It may only bark once there is a bark.
              herds(now, order, (one) => 'barks' in now.counters && can(one))
            : {
                  x: 9 + 6 * Math.cos(now.tick / 14),
                  y: 17 + 6 * Math.sin(now.tick / 14),
              };
};

export const lesson: Lesson = {
    id: 'sheepdog',
    game: 'Sheepdog',
    shows: 'Animals with minds of their own',
    idea: 'You never move a sheep. You only frighten it. Getting twelve of them through one narrow gate is hard because of what each one wants, and no code moves the flock.',
    ticksPerSecond: 12,
    spec: sheepdog,
    steps: [
        {
            title: 'A dog in a field',
            about: 'The field is typed as a map, with one letter for each thing, and readMap turns it into places. The dog goes where you point. With route, it finds its own way around the hedge. A push keeps it out of the hedge.',
            look: 'Drag on the field to run the dog. Point behind the hedge and it goes around.',
            adds: ['fence', 'pen', 'dog'],
            source: [
                {
                    file: 'demos/sheepdog/spec.ts',
                    from: 'const field: MapSpec',
                    to: '};',
                },
            ],
        },
        {
            title: 'Sheep that run from you',
            about: 'A sheep flees from a dog that comes near. Otherwise it drifts towards an unseen spot in the meadow, so none gets stuck in a corner. Sheep push each other apart, half each. That push is why they bunch up, spread out and jam.',
            look: 'Run straight at the flock and it splits. Come from behind, slowly, and it moves as one.',
            adds: ['sheep', 'meadow'],
        },
        {
            title: 'A pen to fill',
            about: 'A sheep that touches the pen becomes another kind, which stays in and fears nothing. That one effect is what keeps it safe, because every other rule is about sheep. The game is won when no sheep are left outside.',
            look: 'Push too many at once and they jam in the gate.',
            adds: ['penned'],
        },
        {
            title: 'Wolves that take stragglers',
            about: 'Wolves go for the nearest sheep, find their way around the hedge, and run from the dog. Nothing tells them to pick stragglers. The sheep far from you are the ones a wolf can reach.',
            look: 'Now you have two jobs, and they pull you to opposite ends of the field.',
            adds: ['wolf', 'eaten'],
        },
        {
            title: 'A bark',
            about: 'The button gives the dog a status for a moment. The status has the tag loud, and sheep and wolves both flee from anything loud, from far away. A bark saves a sheep and scatters the flock, with no rule for either.',
            look: 'Press Bark near the gate, and see why that was a bad idea.',
            adds: ['barking', 'barks', 'bark'],
        },
    ],
    waits(part, entry) {
        if (part !== 'outcomes') return undefined;
        // Winning comes with the pen, and the day ends once everything is there.
        return JSON.stringify(entry).includes('"tick"') ? 4 : 2;
    },
    twists: [
        {
            title: 'Sheep that keep close',
            about: 'A calm sheep also goes to the nearest other sheep. The flock is easier to move, and harder to get through the gate.',
            change: (spec) =>
                edit(spec, 'kinds', 'sheep', (kind) => ({
                    ...kind,
                    movement: [
                        ...(kind.movement as object[]).slice(0, 3),
                        {
                            type: 'seek',
                            target: 'sheep',
                            range: 9,
                            speed: 0.06,
                        },
                        ...(kind.movement as object[]).slice(3),
                    ],
                })),
        },
        {
            title: 'Bold wolves',
            about: 'Wolves only run once the dog is almost on them.',
            change: (spec) =>
                edit(spec, 'kinds', 'wolf', (kind) =>
                    set(kind, 'movement.1.range', 1.4),
                ),
        },
        {
            title: 'A tired dog',
            about: 'The dog is half as fast. You have to think about where to stand.',
            change: (spec) =>
                edit(spec, 'kinds', 'dog', (kind) =>
                    set(kind, 'movement.0.speed', 0.25),
                ),
        },
    ],
    borrow: [
        'Fireflies to herd into a jar while bats hunt them',
        'A teacher who gets a class through a museum',
        'Leaves to blow into a heap, with a wind of your own',
    ],
    files: {
        'spec.ts': 'All the rules, and the field as a map',
        'game.ts': 'Pictures, sounds, the button and the levels',
        'bot.ts':
            'Players that test it: one chases, one herds and one also guards',
        'sheepdog.test.ts': 'What must stay true',
    },
    copy: 'sheepdog',
    ask: 'a game where I herd fireflies into a jar while bats try to eat them',
    bot,
    leads: 'dog',
    tools: game.tools,
    tally: game.tally,
    painter: drawsGame(game),
};
