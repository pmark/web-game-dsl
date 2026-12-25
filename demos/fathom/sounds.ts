import type { SoundTable } from '../../src/gamespec/sound.js';

export const sound: SoundTable = {
    sounds: {
        pearl: {
            wave: 'triangle',
            notes: [784, 1175],
            seconds: 0.22,
            volume: 0.35,
        },
        jet: [
            {
                wave: 'noise',
                notes: [500],
                slide: 5,
                seconds: 0.45,
                volume: 0.22,
            },
            {
                wave: 'sine',
                notes: [220],
                slide: 3,
                seconds: 0.35,
                volume: 0.3,
            },
        ],
        smash: [
            {
                wave: 'noise',
                notes: [1400],
                slide: 0.15,
                seconds: 0.3,
                volume: 0.35,
            },
            {
                wave: 'sine',
                notes: [140],
                slide: 0.4,
                seconds: 0.25,
                volume: 0.45,
            },
        ],
        pop: {
            wave: 'sine',
            notes: [340],
            slide: 2.4,
            seconds: 0.12,
            volume: 0.3,
        },
        ouch: {
            wave: 'square',
            notes: [220, 147],
            slide: 0.7,
            seconds: 0.3,
            volume: 0.3,
        },
        unlock: {
            wave: 'triangle',
            notes: [523, 659, 784],
            seconds: 0.36,
            volume: 0.35,
        },
        down: {
            wave: 'sine',
            notes: [520],
            slide: 0.25,
            seconds: 0.6,
            volume: 0.4,
        },
        lost: {
            wave: 'triangle',
            notes: [330, 262, 196],
            seconds: 0.9,
            volume: 0.4,
        },
    },
    cues: [
        { on: 'remove', who: 'pearl', sound: 'pearl' },
        { on: 'remove', who: 'jet', sound: 'jet' },
        { on: 'remove', who: 'coral', sound: 'smash' },
        { on: 'remove', who: 'stinger', sound: 'pop' },
        { on: 'status', status: 'dazed', sound: 'ouch' },
        { on: 'state', state: 'open', sound: 'unlock' },
        { on: 'won', sound: 'down' },
        { on: 'lost', sound: 'lost' },
    ],
};
