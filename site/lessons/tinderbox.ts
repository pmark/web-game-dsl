import { chooseTarget } from '../../demos/tinderbox/bot';
import { type Power, allPowers, room } from '../../demos/tinderbox/game';
import { createScene } from '../../demos/tinderbox/scene';
import type { Lesson } from './lesson';

const FILE = 'demos/tinderbox/game.ts';
/** What is chosen when the game opens. */
const FIRST: readonly Power[] = ['oil', 'fox', 'fireball'];

export const lesson: Lesson = {
    id: 'tinderbox',
    game: 'Tinderbox',
    shows: 'Powers that combine in ways nobody wrote down',
    idea: 'Seven powers make 128 combinations, and not one of them has a rule of its own. Each power only adds its own few lines. They meet through words that they share, such as hot and flammable.',
    ticksPerSecond: 12,
    spec: room(FIRST),
    steps: [
        {
            title: 'A hero who shoots by itself',
            about: 'The hero’s emitter aims at the nearest enemy, so your thumb only has to move. A slime that is defeated drops two small ones. Being hurt is a proximity rule, which works once per touch. A contact would drain the hero’s health in every tick.',
            look: 'Drag to move. Everything comes to you.',
            from: room([], false),
            adds: ['hero', 'bolt', 'slime', 'slimelet', 'defeated', 'fallen'],
        },
        {
            title: 'One rule for all fire',
            about: 'Whatever is hot sets whatever is flammable on fire, and what burns is hot itself. So fire spreads. The rule names no enemy. Moths fly to anything hot, and are flammable. Beetles have no such tag, so fire can’t hurt them.',
            look: 'Lead a slime past the brazier on the right.',
            adds: ['brazier', 'burning', 'moth', 'beetle'],
        },
        {
            title: 'Oil and water',
            about: 'Oil makes any creature oily for a second, and oily things are flammable. Now a beetle can burn after all. Water puts fire out and washes oil off, because its status clears the other two.',
            look: 'Shoot a barrel when a beetle is near it, and bring some fire.',
            adds: ['barrel', 'oil', 'oily', 'pool', 'wet'],
        },
        {
            title: 'A power: oil shots',
            about: 'This is all that the first power is: a puddle where a shot lands, whether it hits or not. The fire rule and the oil rule do the rest. That goes for you too, because the hero is also a creature.',
            look: 'Shots leave puddles. Don’t stand in one near a flame.',
            from: room(['oil'], false),
            source: [{ file: FILE, from: '    oil: {', to: '    },' }],
        },
        {
            title: 'A power: a fireball',
            about: 'The hero carries it, and it circles. It is hot, so it lights slimes, moths and your own oil, and draws the moths. No rule says any of that.',
            look: 'Oil and a fireball at once are as risky as they sound.',
            from: room(['oil', 'fireball'], false),
            adds: ['fireball'],
            source: [{ file: FILE, from: '    fireball: {', to: '    },' }],
        },
        {
            title: 'A power: a fox',
            about: 'A companion is an ordinary thing that the hero carries. Its movements are a list, tried from the top: catch up, go for an enemy near the hero, or heel. The slimes seek any friend, so it also draws them away from you.',
            look: 'It comes back after eight seconds if it is beaten.',
            from: room(FIRST, false),
            adds: ['fox', 'bite'],
            source: [{ file: FILE, from: '    fox: {', to: '    fireball: {' }],
        },
        {
            title: 'Power-ups that anyone can take',
            about: 'A power-up applies a status to whoever touches it, and the status carries fireballs or shoots. The rules say creature and not hero, so a beetle can take the flame. The blast and the iceball wait here for powers that aren’t switched on.',
            look: 'This is the whole game, with the powers it opens with.',
            from: room(FIRST),
            adds: [
                'flameCharm',
                'star',
                'frostCharm',
                'bell',
                'flaming',
                'frosty',
                'rapid',
                'spitting',
                'spit',
                'toll',
                'scared',
                'iceball',
                'chilled',
                'blast',
            ],
        },
    ],
    // No clock until everything is there.
    waits: (part, entry) =>
        part === 'outcomes' && JSON.stringify(entry).includes('"tick"')
            ? 6
            : undefined,
    twists: [
        {
            title: 'Add ember shots',
            about: 'One tag on the shots. With oil, every puddle that a shot leaves can burn at once.',
            change: () => room([...FIRST, 'ember']),
        },
        {
            title: 'Add volatile fire',
            about: 'Whatever burns away explodes, and the blast is hot. Oil burns away. Good luck.',
            change: () => room([...FIRST, 'volatile']),
        },
        {
            title: 'Add frost shots',
            about: 'Shots chill, and cold puts out fire. It spoils your own fireball, which is worth knowing.',
            change: () => room([...FIRST, 'frost']),
        },
    ],
    borrow: [
        'Spells in a wizard school: wet, frozen, charged and brittle',
        'A kitchen where salt, heat and water act on every ingredient',
        'A garden where pollen, wind and sleepy bees meet',
    ],
    files: {
        'game.ts': 'All the rules. `powers` has one short entry for each power',
        'discoveries.ts': 'Notices which combinations have happened',
        'scene.ts': 'Draws the room',
        'bot.ts': 'A player that isn’t told which powers it has',
        'tinderbox.test.ts': 'What the combinations must do',
    },
    copy: 'honey-hurry',
    ask: 'a wizard duel where wet things conduct lightning, frozen things shatter and fire dries everything, with a few spells to pick from',
    bot: () => (now) => chooseTarget(now),
    leads: 'hero',
    tally: [{ label: 'Defeated', counter: 'defeated' }],
    painter(canvas, floor, step) {
        // Every power's kinds, so that any of them can be drawn.
        const scene = createScene(canvas, floor, room(allPowers));
        return {
            load: scene.begin,
            resize: scene.resize,
            // The first twist is the one with hot shots, and the third has cold ones.
            draw: (frame) =>
                scene.draw(
                    frame,
                    step === 7 ? 'hotBolt' : step === 9 ? 'coldBolt' : 'bolt',
                ),
            ticked: scene.ticked,
        };
    },
};
