/** How it looks and sounds. The rules are in `spec.ts`. */
import type { GameDefinition } from '../../scaffold/definition';
import { scene, sound, sprites } from './art';
import { planner } from './bot';
import { SECONDS, TICKS_PER_SECOND } from './spec';
import { levels } from './streets';

export const game: GameDefinition = {
    title: 'Courier Run',
    cabinet: {
        panel: '#c9683a',
        trim: '#22140f',
        marquee: '#ffe2a6',
        buttons: ['#1f6fc4', '#ffc91f'],
    },
    instructions: `Watch from the green step for as long as you like. Then slide your thumb to dash: grab the gold parcels, dodge everything red and reach the letterbox in ${SECONDS} seconds.`,
    floor: '#e9d6b4',
    ticksPerSecond: TICKS_PER_SECOND,
    // A thumb that is still down after a miss would run off again without a look.
    regrips: 'look',
    scene,
    sprites,
    sound,
    bursts: {
        bursts: {
            go: {
                colors: ['#ffffff', '#d9c29a'],
                count: 8,
                speed: 5,
                seconds: 0.4,
            },
            parcel: {
                colors: ['#ffe08a', '#ffffff', '#f5b52e'],
                count: 14,
                speed: 8,
                ring: 1.8,
            },
            home: {
                colors: ['#ffe08a', '#58c08a', '#6fa9c9', '#ffffff'],
                count: 50,
                speed: 13,
                falls: 12,
                ring: 4,
                seconds: 1.2,
            },
            hurry: { colors: ['#ef3e4a'], ring: 2.4, seconds: 0.5 },
            bump: {
                colors: ['#ffffff', '#ffd45e', '#ef3e4a'],
                count: 16,
                speed: 9,
                ring: 2,
                shake: 0.4,
            },
        },
        cues: [
            { on: 'spawn', who: 'tick', at: 'courier', burst: 'hurry' },
            { on: 'state', state: 'dash', at: 'courier', burst: 'go' },
            {
                on: 'counter',
                counter: 'parcels',
                at: 'courier',
                burst: 'parcel',
            },
            { on: 'counter', counter: 'held', at: 'courier', burst: 'parcel' },
            { on: 'spawn', who: 'bump', burst: 'bump' },
            { on: 'counter', counter: 'homes', at: 'open', burst: 'home' },
        ],
    },
    tally: [
        { label: 'Homes', counter: 'homes' },
        { label: 'Seconds', counter: 'time', low: 1.5 },
        { label: 'Tries', counter: 'tries', color: '#ff6fa3', low: 1 },
    ],
    bot: planner,
    levels,
    spec: levels.spec({ level: 1, seed: 1, carried: {} }),
};
