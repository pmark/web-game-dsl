import type { SoundTable } from '../../src/gamespec/sound.js';

export const sound: SoundTable = {
    sounds: {
        // Played again and again while the engine burns, so that it rumbles.
        burn: [
            {
                wave: 'noise',
                notes: [420],
                slide: 0.6,
                seconds: 0.32,
                volume: 0.13,
            },
            {
                wave: 'sine',
                notes: [62],
                slide: 0.8,
                seconds: 0.3,
                volume: 0.22,
            },
        ],
        landed: {
            wave: 'triangle',
            notes: [392, 523, 659],
            seconds: 0.5,
            volume: 0.32,
        },
        feather: {
            wave: 'sine',
            notes: [659, 784, 988, 1319],
            seconds: 0.9,
            volume: 0.3,
        },
        crash: [
            {
                wave: 'noise',
                notes: [900],
                slide: 0.06,
                seconds: 1.1,
                volume: 0.45,
            },
            {
                wave: 'sine',
                notes: [110],
                slide: 0.3,
                seconds: 0.8,
                volume: 0.5,
            },
        ],
        vent: {
            wave: 'noise',
            notes: [2600],
            slide: 1.5,
            seconds: 1.3,
            volume: 0.09,
        },
        dry: {
            wave: 'square',
            notes: [330, 247, 330, 247],
            seconds: 0.7,
            volume: 0.16,
        },
    },
    cues: [
        { on: 'counter', counter: 'landed', sound: 'landed' },
        { on: 'counter', counter: 'feather', sound: 'feather' },
        { on: 'defeat', who: 'lander', sound: 'crash' },
        { on: 'status', status: 'blowing', sound: 'vent' },
        { on: 'state', state: 'dry', sound: 'dry' },
    ],
};
