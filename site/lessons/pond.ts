import { keeper } from '../../demos/pond/bot';
import { game } from '../../demos/pond/game';
import { pond } from '../../demos/pond/spec';
import type { Player } from '../../src/gamespec/trials';
import { type Lesson, edit, set } from './lesson';
import { drawsGame } from './paint';

/** Looks after the pond, once it has a hand to do it with. */
export const bot = (): Player => {
    const plays = keeper();
    return (now, order, can) =>
        'nets' in now.counters ? plays(now, order, can) : undefined;
};

export const lesson: Lesson = {
    id: 'pond',
    game: 'Pond',
    shows: 'A world that runs itself',
    idea: 'Algae, minnows and pike eat each other, breed and starve. No rule says how many there should be. You only nudge them, with a pinch of food and a net.',
    ticksPerSecond: 12,
    spec: pond,
    steps: [
        {
            title: 'Algae that fill the pond',
            about: 'Algae send out a spore now and then, which lands anywhere. A spore that lands on algae is removed, and any other becomes algae when its time is up. So the pond fills quickly at first and then slows down, and no rule counts anything.',
            look: 'Wait half a minute. New algae only ever appear in the gaps.',
            adds: ['algae', 'spore'],
        },
        {
            title: 'Minnows that eat and rest',
            about: 'A minnow looks for the nearest algae. Eating makes it become another kind, the full minnow, which only drifts. When its lifetime ends, it leaves a hungry minnow in its place. Two kinds and a lifetime make an animal with moods.',
            look: 'The pale ones have just eaten. Watch one turn blue again and set off.',
            adds: ['minnow', 'fullMinnow'],
        },
        {
            title: 'Hunger and young',
            about: 'A timer takes a little health from every fish, so a hungry one that finds nothing starves. Only full minnows have an emitter for young. Together these say that food decides how many fish there are.',
            look: 'The minnows boom while there is plenty, and then most of them starve.',
            adds: ['fry'],
        },
        {
            title: 'Pike that hunt',
            about: 'Pike are built like minnows, and eat them. Minnows get one more line of movement, to flee from pike. It comes first in the list, so fear wins over hunger.',
            look: 'The crowd on top now depends on the crowd below it, half a minute late.',
            adds: ['pike', 'fullPike', 'pikelet'],
        },
        {
            title: 'Your hand',
            about: 'An unseen hand goes to wherever you tap, in one tick. The food command drops a flake there, and the net command takes out a fish near the tap. Both cost something that comes back slowly, so you can only nudge.',
            look: 'Choose Food or Net under the picture, and tap the pond.',
            adds: ['hand', 'flake', 'food', 'feed', 'nets', 'caught', 'net'],
        },
        {
            title: 'A way to win and lose',
            about: 'Lose any of the three and the pond is dead. Tags count a whole family at once: young minnows and full ones are all small. Keep all three for three minutes and you win.',
            look: 'This is the whole game. Leave it alone, and it nearly always dies.',
        },
    ],
    waits(part, entry) {
        if (part === 'outcomes') return 5;
        // Nobody starves before there is a step about it.
        if (part === 'timers' && 'target' in (entry as object)) return 2;
        return undefined;
    },
    twists: [
        {
            title: 'Greedy pike',
            about: 'Full pike have young far more often. The good times get shorter and the famine deeper.',
            change: (spec) =>
                edit(spec, 'kinds', 'fullPike', (kind) =>
                    set(kind, 'emitter.chance', 0.9),
                ),
        },
        {
            title: 'Nervous minnows',
            about: 'Minnows see a pike from twice as far, so they spend their day running instead of eating.',
            change: (spec) =>
                edit(spec, 'kinds', 'minnow', (kind) =>
                    set(kind, 'movement.0.range', 5),
                ),
        },
        {
            title: 'A cold pond',
            about: 'Algae spread at half the speed. Everything above them has to get by with less.',
            change: (spec) =>
                edit(spec, 'kinds', 'algae', (kind) =>
                    set(kind, 'emitter.cooldown', 72),
                ),
        },
    ],
    borrow: [
        'A meadow of grass, rabbits and foxes',
        'A town where shops, customers and thieves follow each other',
        'A garden where weeds take any bed that you leave empty',
    ],
    files: {
        'spec.ts': 'All the rules',
        'game.ts': 'Pictures, sounds, the numbers on top and the two buttons',
        'bot.ts': 'Players that test it, from idle to attentive',
        'pond.test.ts': 'What must stay true',
    },
    copy: 'pond',
    ask: 'a game about a meadow where grass, rabbits and foxes live off each other, and I can only plant seeds or scare off a fox',
    bot,
    tools: game.tools,
    tally: game.tally,
    painter: drawsGame(game),
};
